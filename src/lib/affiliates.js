const asset = (name) => `${import.meta.env.BASE_URL}assets/${encodeURIComponent(name)}`;

export const affiliateCardsByExportType = {
  stl: [
    {
      href: "https://amzn.to/3OBLLUC",
      image: asset("belt lacing.png"),
      alt: "Belt lacing",
      text: "Belt fasteners",
      aria: "Open belt fastener product link",
    },
    {
      href: "https://amzn.to/4tJgLkM",
      image: asset("2 inch wide flat belt.png"),
      alt: "2 inch wide flat belt",
      text: "2 inch wide flat belt",
      aria: "Open 2 inch wide flat belt product link",
    },
  ],
  dxf: [
    {
      href: "https://amzn.to/4tbXhEj",
      image: asset("laser.jpg"),
      alt: "Laser cutter",
      text: "Laser cutting tool",
      aria: "Open laser product link",
    },
    {
      href: "https://amzn.to/3QB0waS",
      image: asset("gasket.jpg"),
      alt: "Gasket material",
      text: "Gasket material",
      aria: "Open gasket material product link",
    },
  ],
};

export const primaryAffiliateByProject = {
  vBeltPulley: {
    href: "https://amzn.to/4t7NhMc",
    image: asset("linkbelt.jpg"),
    alt: "Link belt",
    text: "V-belt link belt",
    aria: "Open V-belt link belt product link",
  },
  sprocket: {
    href: "https://amzn.to/4n4oUNW",
    image: asset("chain.jpg"),
    alt: "Roller chain",
    text: "Roller chain",
    aria: "Open roller chain product link",
  },
  straightCutGear: {
    href: "https://amzn.to/4emyzxl",
    image: asset("bearing.jpg"),
    alt: "Bearing",
    text: "Bearings",
    aria: "Open bearing product link",
  },
  bevelGear: {
    href: "https://amzn.to/4emyzxl",
    image: asset("bearing.jpg"),
    alt: "Bearing",
    text: "Bearings",
    aria: "Open bearing product link",
  },
  shaftSpacer: {
    href: "https://amzn.to/4emyzxl",
    image: asset("bearing.jpg"),
    alt: "Bearing",
    text: "Bearings",
    aria: "Open bearing product link",
  },
};

export const secondaryAffiliateByProject = {
  sprocket: {
    href: "https://amzn.to/4w4FJfP",
    image: asset("conveyorchain.jpg"),
    alt: "Conveyor chain",
    text: "Conveyor chain",
    aria: "Open conveyor chain product link",
  },
  straightCutGear: {
    href: "https://amzn.to/3QWyJBG",
    image: asset("shaft.jpg"),
    alt: "Shaft stock",
    text: "Shaft stock",
    aria: "Open shaft stock product link",
  },
  bevelGear: {
    href: "https://amzn.to/3QWyJBG",
    image: asset("shaft.jpg"),
    alt: "Shaft stock",
    text: "Shaft stock",
    aria: "Open shaft stock product link",
  },
  shaftSpacer: {
    href: "https://amzn.to/3QWyJBG",
    image: asset("shaft.jpg"),
    alt: "Shaft stock",
    text: "Shaft stock",
    aria: "Open shaft stock product link",
  },
};

export const driveSupplyAffiliateCards = [
  {
    category: "Belt lacing",
    href: "https://amzn.to/3OBLLUC",
    image: asset("belt lacing.png"),
    alt: "Flat belt lacing",
    text: "Belt fasteners",
    aria: "Open belt fastener product link",
  },
  {
    category: "Flat belt",
    href: "https://amzn.to/4tJgLkM",
    image: asset("2 inch wide flat belt.png"),
    alt: "2 inch wide flat belt",
    text: "Flat belt stock",
    aria: "Open flat belt product link",
  },
  {
    category: "V-belt",
    href: "https://amzn.to/4t7NhMc",
    image: asset("linkbelt.jpg"),
    alt: "Link belt",
    text: "Link belt",
    aria: "Open V-belt link belt product link",
  },
  {
    category: "Chain",
    href: "https://amzn.to/4n4oUNW",
    image: asset("chain.jpg"),
    alt: "Roller chain",
    text: "Roller chain",
    aria: "Open roller chain product link",
  },
  {
    category: "Conveyor chain",
    href: "https://amzn.to/4w4FJfP",
    image: asset("conveyorchain.jpg"),
    alt: "Conveyor chain",
    text: "Conveyor chain",
    aria: "Open conveyor chain product link",
  },
  {
    category: "Shafts",
    href: "https://amzn.to/3QWyJBG",
    image: asset("shaft.jpg"),
    alt: "Shaft stock",
    text: "Shaft stock",
    aria: "Open shaft stock product link",
  },
  {
    category: "Bearings",
    href: "https://amzn.to/4emyzxl",
    image: asset("bearing.jpg"),
    alt: "Bearing",
    text: "Bearings",
    aria: "Open bearing product link",
  },
];

export function supplySearch(query) {
  return "https://www.amazon.com/s?k=" + encodeURIComponent(query) + "&tag=b56em9-20";
}

function searchCard(card, text, query, product) {
  return { ...card, text, product, href: supplySearch(query), aria: "Find " + text + " on Amazon" };
}

export function affiliateCardsFor(projectKey, exportType, params, engine) {
  if (["straightCutGear", "bevelGear", "shaftSpacer"].includes(projectKey)) {
    const size = Number((params.shaftDiameter ?? params.spacerBore).toFixed(4)) + " in";
    return [
      searchCard(primaryAffiliateByProject[projectKey], size + " bore bearings", size + " bore bearings", "Bearings"),
      searchCard(secondaryAffiliateByProject[projectKey], size + " shaft stock", size + " diameter precision shaft stock", "Shaft stock"),
    ];
  }
  if (projectKey === "sprocket") {
    const preset = engine.sprocketChainPresets[params.sprocketChainKey];
    const size = preset.label;
    const stock = preset.family === "Ag" ? secondaryAffiliateByProject.sprocket : primaryAffiliateByProject.sprocket;
    return [
      searchCard(stock, size + " chain", size + " chain", "Chain"),
      searchCard(stock, size + " master links", size + " chain connecting master link", "Master links"),
    ];
  }
  if (projectKey === "lineshaftHanger" || projectKey === "speedReductionBracket") {
    const diameter = params.hangerBoreDiameter ?? params.reducerBoreDiameter;
    const size = Number((diameter * 25.4).toFixed(2)) + " mm OD";
    return [
      searchCard(primaryAffiliateByProject.shaftSpacer, size + " bearings", size + " bearings", "Bearings"),
      searchCard(secondaryAffiliateByProject.shaftSpacer, "Shaft stock", "precision steel shaft stock", "Shaft stock"),
    ];
  }
  if (projectKey === "vBeltPulley") {
    const size = Number(params.vGrooveTopWidth.toFixed(3)) + " in";
    return [
      searchCard(primaryAffiliateByProject.vBeltPulley, size + " V-belts", size + " wide V belt", "V-belts"),
      primaryAffiliateByProject.vBeltPulley,
    ];
  }
  if (projectKey === "flatBeltPulley" && params.overallWidth !== 2) {
    const width = Number(params.overallWidth.toFixed(3)) + " in";
    return [affiliateCardsByExportType.stl[0],
      searchCard(affiliateCardsByExportType.stl[1], width + " flat belt stock", width + " flat drive belt", "Flat belt stock")];
  }
  const baseCards = exportType === "dxf" ? affiliateCardsByExportType.dxf : affiliateCardsByExportType.stl;
  return [
    primaryAffiliateByProject[projectKey] || baseCards[0],
    secondaryAffiliateByProject[projectKey] || baseCards[1],
  ];
}
