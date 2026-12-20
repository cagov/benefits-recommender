const test = require("node:test");
const assert = require("node:assert/strict");
const { assembleLinks } = require("../src/shared/links");
const { assembleSnippets } = require("../src/shared/snippets");
const { generateHtml } = require("../src/shared/templates");

const icon = "taxBook";

const englishCard = {
  lead: "Help for people affected by the Los Angeles fires",
  catalyst: "How to get disaster assistance",
  url: "https://www.ca.gov/lafires/",
  icon,
  analytics: "",
};

const spanishCard = {
  lead: "Créditos fiscales para trabajadores",
  catalyst: "Cómo solicitar",
  url: "https://example.com/eitc-es",
  icon,
  analytics: "",
};

const targets = [
  {
    id: "lafires",
    translations: { en: englishCard },
  },
  {
    id: "eitc",
    translations: {
      en: {
        lead: "Tax credits for working",
        catalyst: "How to apply",
        url: "https://example.com/eitc-en",
        icon,
        analytics: "",
      },
      es: spanishCard,
    },
  },
];

const snippets = [
  { placement: "header", language: "es", text: "Consulte si es elegible" },
  { placement: "header", language: "en", text: "Check if you are eligible" },
  { placement: "tagline", language: "en", text: "You might be able to get:" },
  {
    placement: "experiment_name",
    language: "en",
    text: "2023-08-01-resume-tracking",
  },
];

const htmlData = (links, extras = {}) => ({
  header: "Consulte si es elegible",
  headerLanguage: "es",
  links,
  experimentName: "2023-08-01-resume-tracking",
  experimentVariation: "lafires",
  host: { query: "https://example.ca.gov/page", selection: "null" },
  language: { query: "es", selection: "es" },
  ...extras,
});

test("fallback keeps the requested language field and records the catalog language of the displayed text", () => {
  const links = assembleLinks(targets, "es", undefined);
  const fires = links.find((link) => link.id === "lafires");
  const eitc = links.find((link) => link.id === "eitc");

  assert.equal(fires.language, "es");
  assert.equal(fires.lead, englishCard.lead);
  assert.equal(fires.catalyst, englishCard.catalyst);
  assert.equal(fires.url, englishCard.url);
  assert.equal(fires.leadLanguage, "en");
  assert.equal(fires.catalystLanguage, "en");
  assert.equal(Object.hasOwn(fires, "urlLanguage"), false);
  assert.equal(Object.hasOwn(fires, "contentLanguage"), false);

  assert.equal(eitc.language, "es");
  assert.equal(eitc.lead, spanishCard.lead);
  assert.equal(eitc.catalyst, spanishCard.catalyst);
  assert.equal(eitc.url, spanishCard.url);
  assert.equal(eitc.leadLanguage, "es");
  assert.equal(eitc.catalystLanguage, "es");
});

test("a missing Spanish field falls back to English and does not use a third language", () => {
  const mixedCatalog = [
    {
      id: "third",
      translations: {
        en: {
          lead: "English lead",
          catalyst: "English catalyst",
          url: "https://example.com/en",
          icon,
        },
        fr: {
          lead: "Texte français",
          catalyst: "Continuer",
          url: "https://example.com/fr",
          icon,
        },
      },
    },
  ];
  const [link] = assembleLinks(mixedCatalog, "es", undefined);
  assert.equal(link.lead, "English lead");
  assert.equal(link.catalyst, "English catalyst");
  assert.equal(link.url, "https://example.com/en");
  assert.equal(link.leadLanguage, "en");
  assert.equal(link.catalystLanguage, "en");
  assert.equal(link.language, "es");
});

test("a missing Spanish lead or catalyst still falls back to the English field", () => {
  const [lead] = assembleLinks(
    [
      {
        id: "nolead",
        translations: {
          en: {
            lead: "English lead",
            catalyst: "Go",
            url: "https://example.com/en",
            icon,
          },
          es: { catalyst: "Ir", url: "https://example.com/es", icon },
        },
      },
    ],
    "es",
    undefined
  );
  assert.equal(lead.lead, "English lead");
  assert.equal(lead.leadLanguage, "en");
  assert.equal(lead.catalyst, "Ir");
  assert.equal(lead.catalystLanguage, "es");

  const [catalyst] = assembleLinks(
    [
      {
        id: "nocat",
        translations: {
          en: {
            lead: "English lead",
            catalyst: "English go",
            url: "https://example.com/en",
            icon,
          },
          es: { lead: "Texto", url: "https://example.com/es", icon },
        },
      },
    ],
    "es",
    undefined
  );
  assert.equal(catalyst.lead, "Texto");
  assert.equal(catalyst.leadLanguage, "es");
  assert.equal(catalyst.catalyst, "English go");
  assert.equal(catalyst.catalystLanguage, "en");
});

test("a target with no English translation still throws", () => {
  const spanishOnly = [
    {
      id: "solo",
      translations: {
        es: {
          lead: "Solo español",
          catalyst: "Continuar",
          url: "https://example.com/solo",
          icon,
        },
      },
    },
  ];
  assert.throws(() => assembleLinks(spanishOnly, "en", undefined));
});

test("existing link fields and analytics parameters stay unchanged", () => {
  const [link] = assembleLinks(targets, "es", undefined);
  for (const key of ["id", "language", "lead", "catalyst", "url", "graphic"]) {
    assert.equal(Object.hasOwn(link, key), true);
  }

  const hostDef = { id: "cdph_wic_elig" };
  const [tracked] = assembleLinks(
    [
      {
        id: "wic",
        translations: {
          en: {
            lead: "Cash aid",
            catalyst: "How to get WIC",
            url: "https://myfamily.wic.ca.gov/Home/HowCanIGetWIC",
            icon,
            analytics: "ga",
          },
        },
      },
    ],
    "en",
    hostDef
  );
  assert.equal(
    tracked.url,
    "https://myfamily.wic.ca.gov/Home/HowCanIGetWIC?utm_source=cdph_wic_elig&utm_medium=referral&utm_campaign=odibr"
  );

  const [bad] = assembleLinks(
    [
      {
        id: "bad",
        translations: {
          en: {
            lead: "Lead",
            catalyst: "Go",
            url: "not a url",
            icon,
            analytics: "ga",
          },
        },
      },
    ],
    "en",
    hostDef
  );
  assert.equal(bad.url, "not a url");
});

test("snippet ranking is unchanged and the chosen header language is recorded", () => {
  const result = assembleSnippets(snippets, "es", undefined);
  assert.equal(result.header, "Consulte si es elegible");
  assert.equal(result.headerLanguage, "es");
  assert.equal(result.tagline, "You might be able to get:");
  assert.equal(result.experimentName, "2023-08-01-resume-tracking");
  assert.equal(Object.hasOwn(result, "taglineLanguage"), false);
  assert.equal(Object.hasOwn(result, "experimentNameLanguage"), false);
});

test("HTML marks the catalog language of the heading and card text", () => {
  const links = assembleLinks(targets, "es", undefined);
  const html = generateHtml(htmlData(links), undefined);
  assert.match(html, /<h2 lang="es">Consulte si es elegible<\/h2>/);
  assert.match(
    html,
    /<span class="lead" lang="en">Help for people affected by the Los Angeles fires<\/span>/
  );
  assert.match(
    html,
    /<a class="catalyst" lang="en" href="https:\/\/www.ca.gov\/lafires\/"/
  );
  assert.match(
    html,
    /<span class="lead" lang="es">Créditos fiscales para trabajadores<\/span>/
  );
  assert.match(html, /Cómo solicitar<span class="open-icon"/);
  assert.equal(html.includes("hreflang="), false);
  assert.equal(html.includes("language-note"), false);
  assert.equal(html.includes('lang="en" href="https://www.ca.gov/lafires/"') && html.includes('<a class="catalyst" lang="en"'), true);
});

test("zh-Hans is a valid lang value, and an unknown tag is omitted", () => {
  const chinese = [
    {
      id: "zh",
      translations: {
        en: englishCard,
        "zh-Hans": {
          lead: "火灾援助",
          catalyst: "如何申请",
          url: "https://example.com/zh",
          icon,
        },
      },
    },
  ];
  const links = assembleLinks(chinese, "zh-Hans", undefined);
  assert.equal(links[0].leadLanguage, "zh-Hans");
  const html = generateHtml(
    htmlData(links, {
      header: "查看资格",
      headerLanguage: "zh-Hans",
      language: { query: "zh-Hans", selection: "zh-Hans" },
    }),
    undefined
  );
  assert.match(html, /<h2 lang="zh-Hans">查看资格<\/h2>/);
  assert.match(html, /<span class="lead" lang="zh-Hans">火灾援助<\/span>/);

  const unknown = generateHtml(
    htmlData(
      [
        {
          ...links[0],
          leadLanguage: "not a tag",
          catalystLanguage: "not a tag",
          language: "es",
        },
      ],
      { header: "查看资格", headerLanguage: "not a tag" }
    ),
    undefined
  );
  assert.equal(unknown.includes('lang="not a tag"'), false);
  assert.match(unknown, /<h2>查看资格<\/h2>/);
});

test("templates still render when the language fields are absent", () => {
  const html = generateHtml(
    {
      header: "Check if you are eligible",
      links: [
        {
          id: "lafires",
          language: "en",
          lead: englishCard.lead,
          catalyst: englishCard.catalyst,
          url: englishCard.url,
          graphic: "",
        },
      ],
      experimentName: "2023-08-01-resume-tracking",
      experimentVariation: "lafires",
      host: { query: "https://example.ca.gov/page", selection: "null" },
      language: { query: "en", selection: "en" },
    },
    undefined
  );
  assert.match(html, /<h2>Check if you are eligible<\/h2>/);
  assert.match(
    html,
    /<span class="lead">Help for people affected by the Los Angeles fires<\/span>/
  );
  assert.match(html, /<a class="catalyst" href="https:\/\/www.ca.gov\/lafires\/"/);
});
