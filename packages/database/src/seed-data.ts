/**
 * Initial structured content taken from the Albayan website brief.
 *
 * Rules applied here:
 *  - Customer-facing copy is verbatim from the brief. Designer/editorial notes are NOT copied into public fields.
 *  - Anything the brief marks "proposed", "to verify" or "pending approval" is seeded as DRAFT (admin-only) with an
 *    internal note explaining what must be verified before publishing.
 *  - No product, price, pack size, stock, warranty, certification or distributor claim is invented.
 *  - Arabic fields are left empty: Arabic copy must be written and reviewed by the business before it is enabled.
 */

export const DEFAULT_SETTINGS = {
  contact: {
    companyNameEn: "Albayan Diamond Trading Est.",
    companyNameAr: null as string | null,
    phone: "+966596558374",
    whatsapp: "+966596558374",
    email: "sales1@albayan-trading.com",
    website: "www.albayan-diamond.com",
    addressEn: "Building 8660, Al Qandeel Street, Al Aziziya District, P.O. Box 23334, Jeddah, Kingdom of Saudi Arabia",
    addressAr: null as string | null,
    contactPerson: "Salman Shabbir",
    mapUrl: null as string | null,
    businessHoursEn: null as string | null,
  },
  whatsapp_starter: {
    en: "Hello Albayan, I would like a quotation for [product or project]. Quantity or dimensions [details]. Delivery city [city].",
    ar: null as string | null,
  },
  /** `arabicApproved` is the business sign-off gate: Arabic is only switchable after the content has been reviewed. */
  locales: { enabled: ["en"] as Array<"en" | "ar">, default: "en" as "en" | "ar", arabicApproved: false },
  privacy: { noticeVersion: "2026-draft" },
  seo: {
    siteNameEn: "Albayan Diamond Trading Est.",
    siteNameAr: null as string | null,
    defaultDescriptionEn:
      "Laboratory supplies and custom furniture in Saudi Arabia. Send your product list or room drawing to Albayan Diamond Trading Est. in Jeddah for a quotation.",
    defaultDescriptionAr: null as string | null,
    defaultOgImageUrl: null as string | null,
  },
} as const;

export type SettingKey = keyof typeof DEFAULT_SETTINGS;

type SeedBrand = {
  slug: string;
  profileGroup: number;
  nameEn: string;
  descriptionEn: string;
  status: "PUBLISHED" | "DRAFT";
  internalNotes?: string;
  manufacturerCatalogueUrl?: string;
};

export const BRANDS: SeedBrand[] = [
  { slug: "borosil", profileGroup: 1, nameEn: "Borosil Scientific", status: "PUBLISHED", descriptionEn: "Volumetric and general laboratory glassware, bottles and caps, microbiology glassware and electric glass dryers.", internalNotes: "Describe Borosil authorization only within the scope and validity of the current authorization letter. Use approved logo artwork." },
  { slug: "apera-instruments", profileGroup: 2, nameEn: "Apera Instruments", status: "PUBLISHED", descriptionEn: "Pocket, portable and benchtop pH, conductivity and TDS meters. Portable and benchtop dissolved oxygen meters, portable turbidity meters, water hardness testing, multiparameter meters and sensors." },
  { slug: "dlab", profileGroup: 3, nameEn: "DLAB", status: "PUBLISHED", descriptionEn: "Bottle-top dispensers, digital burettes, electronic pipettes and controllers. Magnetic, hotplate and overhead stirrers, homogenizers, high-speed centrifuges, vortex mixers, shakers, tube rollers, microplate mixers, dry baths and SafeVac vacuum-controlled aspiration systems." },
  { slug: "nabertherm", profileGroup: 4, nameEn: "Nabertherm", status: "PUBLISHED", descriptionEn: "Economy muffle furnaces up to 1,100 °C and other muffle furnace ranges up to 1,100, 1,200 or 1,400 °C, depending on model." },
  { slug: "alwsci", profileGroup: 5, nameEn: "ALWSCI Technologies", status: "PUBLISHED", descriptionEn: "HPLC, GC headspace and TOC vials, racks, crimp caps in different sizes, COD tubes, clear and amber sample bottles, manual crimpers and decrimpers, GL45 safety and mobile-phase caps." },
  { slug: "ohaus", profileGroup: 6, nameEn: "OHAUS", status: "PUBLISHED", descriptionEn: "Analytical, precision, industrial and moisture balances, counting scales and calibration weights." },
  { slug: "sterlitech", profileGroup: 7, nameEn: "Sterlitech", status: "PUBLISHED", descriptionEn: "Filtration systems, holders and apparatus, solvent filtration, WaterVac, multi-branch manifolds, multi-brand systems, MCE membrane filters, syringe filters and general lab filters.", internalNotes: "Confirm the supplier for WaterVac and other mixed-brand entries." },
  { slug: "atago", profileGroup: 8, nameEn: "ATAGO", status: "PUBLISHED", descriptionEn: "PAL series pocket refractometers, digital refractometers, digital salt meters, combined Brix and salt meters, pocket Brix and acidity meters, frying oil monitors and polarimeters." },
  { slug: "ika", profileGroup: 9, nameEn: "IKA", status: "PUBLISHED", descriptionEn: "Magnetic and overhead stirrers, shakers, dispersers, mills, heating baths, hot plates, thermostats, centrifuges, rotary evaporators, laboratory reactors, pipettes and calorimeters." },
  { slug: "bwb-technologies", profileGroup: 10, nameEn: "BWB Technologies", status: "DRAFT", descriptionEn: "Advanced flame photometers.", internalNotes: "Profile group 10 is titled 'BWB Technologies and spectroscopy'. List UV-Vis spectrophotometers separately under Jenway and Thermo Scientific. Confirm the brand listing before publishing." },
  { slug: "benchmark-scientific", profileGroup: 11, nameEn: "Benchmark Scientific", status: "PUBLISHED", descriptionEn: "Shaking incubators, ultrasonic and ball mill homogenizers, BeadBlaster 24 microtube homogenizers, refrigerated high-speed centrifuges, microcentrifuges, glass bead sterilizers, PCR workstations and loop sterilizers." },
  { slug: "testo", profileGroup: 12, nameEn: "testo", status: "PUBLISHED", descriptionEn: "Wall-mounted thermometers and humidity meters, digital indoor thermohygrometers, steam, handheld and infrared thermometers, and data loggers." },
  { slug: "witeg", profileGroup: 13, nameEn: "witeg", status: "PUBLISHED", descriptionEn: "Standard, circulating, viscosity and shaking water baths, ultrasonic cleaners, autoclaves, incubators, drying ovens and moisture analyzers." },
  { slug: "mitutoyo", profileGroup: 14, nameEn: "Mitutoyo", status: "DRAFT", descriptionEn: "Digital calipers and micrometers, bore gauges, dial indicators, thickness and height gauges, manometers, protractors, feeler gauges, rulers and stopwatches.", internalNotes: "Profile group 14 is 'Mitutoyo / measurement tools'. Confirm the supplier for general measurement tools and mixed-brand entries; preserve the category even when a brand assignment is pending." },
  { slug: "js-artmay", profileGroup: 15, nameEn: "JS ARTMAY", status: "DRAFT", descriptionEn: "Laboratory furniture, fume hoods, steel, stainless steel, steel-and-wood and wooden benches, wall and chemical cabinets, eyewash and emergency showers, chairs and worktops in epoxy, Trespa and Top Stone.", internalNotes: "VERIFY the exact trading name against the original logo before publishing group 15." },
  { slug: "optika", profileGroup: 16, nameEn: "OPTIKA", status: "PUBLISHED", descriptionEn: "Educational, industrial, laboratory and digital microscopes." },
  { slug: "biobase", profileGroup: 17, nameEn: "BIOBASE", status: "PUBLISHED", descriptionEn: "Laboratory refrigerators, autoclaves, incubators, ovens, anaerobic jars, colony counters, biological air samplers, laminar flow units, biological safety cabinets, UV cabinets and fume hoods. Electronic density and precision balances, analytical balances, large electronic scales and balance tables." },
  {
    slug: "abdos",
    profileGroup: 0,
    nameEn: "ABDOS",
    status: "DRAFT",
    descriptionEn: "Explore ABDOS labware for sample collection, liquid handling, storage and routine laboratory work. Send the item code or describe the format you need.",
    manufacturerCatalogueUrl: "https://www.abdoslifesciences.com/catalogues/",
    internalNotes: "PROPOSED RANGE — pending company approval. Check the current product record before displaying pack quantities, compatibility or sterility. Do NOT imply local stock or authorized distributor status. Manufacturer references: www.abdoslifesciences.com/product-category/ and /catalogues/.",
  },
];

type SeedCategory = { slug: string; nameEn: string; descriptionEn: string; status: "PUBLISHED" | "DRAFT"; sortOrder: number };

export const CATEGORIES: SeedCategory[] = [
  { slug: "glassware-plasticware", nameEn: "Glassware & plasticware", status: "PUBLISHED", sortOrder: 10, descriptionEn: "Flasks, cylinders, beakers, bottles, caps, tubes, racks, pipette tips and storage boxes." },
  { slug: "liquid-handling-sample-preparation", nameEn: "Liquid handling & sample preparation", status: "PUBLISHED", sortOrder: 20, descriptionEn: "Pipettes, dispensers, burettes, mixers, mills, homogenizers, centrifuges and shakers." },
  { slug: "chromatography-filtration", nameEn: "Chromatography & filtration", status: "PUBLISHED", sortOrder: 30, descriptionEn: "HPLC, GC headspace and TOC vials, closures, solvent handling, membranes and filtration assemblies." },
  { slug: "water-food-testing", nameEn: "Water & food testing", status: "PUBLISHED", sortOrder: 40, descriptionEn: "pH, conductivity, TDS, dissolved oxygen, turbidity, hardness, Brix, salinity, acidity and frying oil instruments." },
  { slug: "analytical-instruments-weighing", nameEn: "Analytical instruments & weighing", status: "PUBLISHED", sortOrder: 50, descriptionEn: "Photometers, UV-Vis spectrophotometers, polarimeters, balances, scales, moisture analysis and weights." },
  { slug: "heating-cooling-cleaning", nameEn: "Heating, cooling & cleaning", status: "PUBLISHED", sortOrder: 60, descriptionEn: "Furnaces, baths, ovens, refrigerators, ultrasonic cleaners, stirrers and temperature controls." },
  { slug: "microbiology-life-sciences", nameEn: "Microbiology & life sciences", status: "PUBLISHED", sortOrder: 70, descriptionEn: "Incubators, autoclaves, air samplers, colony counters, microscopy, PCR products and safety cabinets." },
  { slug: "industrial-measurement", nameEn: "Industrial measurement", status: "PUBLISHED", sortOrder: 80, descriptionEn: "Dimensional gauges, calipers, micrometers, thermometers, humidity meters and data loggers." },
  { slug: "lab-furniture-safety", nameEn: "Lab furniture & safety", status: "PUBLISHED", sortOrder: 90, descriptionEn: "Benches, ventilation equipment, cabinets, chairs and emergency fixtures." },
  // ABDOS product families — PROPOSED, pending approval.
  { slug: "abdos-centrifuge-ware", nameEn: "Centrifuge ware", status: "DRAFT", sortOrder: 110, descriptionEn: "Microcentrifuge tubes and 15 mL or 50 mL conical tubes. Select volume, cap, packaging and sterility." },
  { slug: "abdos-liquid-handling", nameEn: "Liquid handling", status: "DRAFT", sortOrder: 120, descriptionEn: "Adjustable pipettes, standard and filtered tips, tip racks and reservoirs. Ask for pipette model and volume range." },
  { slug: "abdos-cryogenic-storage", nameEn: "Cryogenic storage", status: "DRAFT", sortOrder: 130, descriptionEn: "Cryovials and freezer boxes." },
  { slug: "abdos-microbiology", nameEn: "Microbiology", status: "DRAFT", sortOrder: 140, descriptionEn: "Petri dishes, inoculation loops and spreaders." },
  { slug: "abdos-cell-culture", nameEn: "Cell culture", status: "DRAFT", sortOrder: 150, descriptionEn: "Culture flasks, plates, dishes and media bottles." },
  { slug: "abdos-pcr-supplies", nameEn: "PCR supplies", status: "DRAFT", sortOrder: 160, descriptionEn: "PCR tubes, strips and plates." },
  { slug: "abdos-racks-boxes", nameEn: "Racks & boxes", status: "DRAFT", sortOrder: 170, descriptionEn: "Tube stands, multi-purpose racks and storage boxes." },
  { slug: "abdos-bottles-carboys", nameEn: "Bottles & carboys", status: "DRAFT", sortOrder: 180, descriptionEn: "Narrow- and wide-mouth bottles, media containers and carboys." },
  { slug: "abdos-general-labware", nameEn: "General labware", status: "DRAFT", sortOrder: 190, descriptionEn: "Plastic beakers, measuring cylinders, funnels and wash bottles." },
];

export type Section = { title: string; body: string; example?: boolean };

type SeedFurniture = {
  slug: string;
  kind: "LABORATORY" | "EDUCATION" | "OFFICE" | "KITCHEN" | "HOME" | "INTERIOR_DOORS" | "PARTITIONS";
  nameEn: string;
  summaryEn: string;
  sortOrder: number;
  content: { cta: string; sections: Section[]; enquiryPrompt?: string; exampleEnquiry?: string; process?: string[] };
};

const PROCESS = [
  "Share a sketch, photos or a bill of quantities.",
  "Review dimensions, materials, hardware and scope with sales.",
  "Approve the quotation, drawing and finish sample.",
  "Agree on fabrication, delivery and installation responsibilities.",
  "Inspect the completed work and record any follow-up items.",
];

export const FURNITURE: SeedFurniture[] = [
  {
    slug: "laboratory-furniture",
    kind: "LABORATORY",
    nameEn: "Laboratory furniture",
    sortOrder: 10,
    summaryEn: "Plan a new laboratory or update an existing bench. Send your layout and instrument list so we can discuss the work surface, storage and service connections for each workstation.",
    content: {
      cta: "Plan Your Space",
      sections: [
        { title: "Benches", body: "Wall and island benches, sink stations, instrument benches and dedicated balance tables." },
        { title: "Frames & cabinets", body: "Steel H-frame or C-frame with adjustable feet, floor-standing or suspended storage, stainless steel benches, wooden units and steel frames with wood cabinets." },
        { title: "Work surfaces", body: "Epoxy resin, compact laminate including Trespa, Top Stone and granite options. Tell us the intended use, exposure, load and cleaning requirements before we recommend a surface." },
        { title: "Storage & fittings", body: "Base units, drawer pedestals, wall cabinets, glazed cupboards, reagent shelves, sinks, taps, chairs and stools." },
        { title: "Safety equipment", body: "Fume hoods, chemical storage cabinets, eyewash stations and emergency showers. Biological safety cabinets and laminar flow units are listed separately under Laboratory Products." },
        { title: "Services to coordinate", body: "Mark power outlets, water, drainage, gas and extraction points on the drawing. Responsibility for all connections and commissioning is confirmed in the offer." },
        { title: "Example project configuration", example: true, body: "A wall bench with a powder-coated steel frame, 18 mm melamine-faced plywood cabinets, 2 mm PVC edge banding, aluminium handles, soft-close hinges and three-section telescopic drawer slides. We offer a choice of storage modules and worktop after reviewing the application." },
      ],
      enquiryPrompt: "Send a floor plan or a sketch with room measurements. Mark doors, windows, sinks and existing utilities. Include instrument dimensions and weights so we can review clearances and access.",
    },
  },
  {
    slug: "school-university-furniture",
    kind: "EDUCATION",
    nameEn: "School & university furniture",
    sortOrder: 20,
    summaryEn: "Furnish a classroom, library or teaching laboratory around the number of students, the activities they perform and the space available.",
    content: {
      cta: "Request a Classroom Layout Quote",
      sections: [
        { title: "Classrooms", body: "Single and double student desks, chairs, teacher desks, whiteboard storage and lockers. Tell us the grade level, number of students and preferred seating layout." },
        { title: "Science laboratories", body: "Student work islands, demonstration benches, storage, stools and sink units. Tell us the subject, group size, equipment and utilities." },
        { title: "Computer rooms", body: "Individual desks, shared computer rows, cable access, CPU compartments and instructor stations. Tell us the monitor count, device sizes and power locations." },
        { title: "Libraries", body: "Single- and double-sided shelving, reading tables, study carrels and circulation counters. Tell us the shelf capacity, aisle layout and available wall lengths." },
        { title: "Early learning", body: "Low tables, chairs, cubbies and activity storage. We confirm the age range, edge details, fixing method and school requirements." },
        { title: "Staff & administration", body: "Reception counters, principal and teacher desks, staff storage, meeting tables and filing cabinets. We confirm team size and field measurements." },
      ],
      exampleEnquiry: "We need furniture for three classrooms in Jeddah, with 24 students in each. Please quote for 36 double desks, 72 student chairs and three teacher stations. We have attached the floor plans.",
    },
  },
  {
    slug: "office-furniture",
    kind: "OFFICE",
    nameEn: "Office furniture",
    sortOrder: 30,
    summaryEn: "Plan individual desks, shared workstations, executive offices, meeting tables, reception counters, filing units and mobile drawers. Send staff numbers, equipment sizes and cable requirements.",
    content: { cta: "Plan Your Space", sections: [], process: PROCESS },
  },
  {
    slug: "kitchens",
    kind: "KITCHEN",
    nameEn: "Kitchens",
    sortOrder: 40,
    summaryEn: "Combine base and wall cabinets, tall pantry units, drawers, islands and worktops. Share wall lengths, appliance models, sink location and finish preferences.",
    content: { cta: "Plan Your Space", sections: [], process: PROCESS },
  },
  {
    slug: "home-furniture",
    kind: "HOME",
    nameEn: "Home furniture",
    sortOrder: 50,
    summaryEn: "Explore wardrobes, TV units, shelving, study desks, vanities and fitted storage. Send the available width, depth and height with a photo of the space.",
    content: { cta: "Plan Your Space", sections: [], process: PROCESS },
  },
  {
    slug: "interior-doors",
    kind: "INTERIOR_DOORS",
    nameEn: "Interior doors",
    sortOrder: 60,
    summaryEn: "Request hinged or sliding wooden doors, frames, trims and hardware. Include the opening size, wall thickness, swing direction, finish and quantity.",
    content: { cta: "Plan Your Space", sections: [], process: PROCESS },
  },
  {
    slug: "toilet-doors-partitions",
    kind: "PARTITIONS",
    nameEn: "Toilet doors & partitions",
    sortOrder: 70,
    summaryEn: "Describe the washroom layout, cubicle count, door openings and moisture exposure. We confirm the proposed panel material, fittings and hardware before ordering.",
    content: { cta: "Plan Your Space", sections: [], process: PROCESS },
  },
];

/** Page copy blocks. Keys are stable identifiers used by the web app. */
export const CONTENT_BLOCKS: Record<string, { en: Record<string, unknown>; status: "PUBLISHED" | "DRAFT" }> = {
  "home.hero": {
    status: "PUBLISHED",
    en: {
      headline: "Laboratory supplies and custom furniture in Saudi Arabia",
      intro: "From a single box of pipette tips to a fully furnished science classroom, Albayan Diamond Trading Est. helps you select equipment, supplies and furniture for the way you work. Send us your product list or room drawing for a quotation.",
      primaryCta: "Browse Lab Products",
      secondaryCta: "Explore Furniture",
    },
  },
  "home.sections": {
    status: "PUBLISHED",
    en: {
      labProducts: { title: "Laboratory products", body: "Find glassware, plasticware, instruments and testing equipment by application or brand.", cta: "Browse Lab Products" },
      furniture: { title: "Furniture", body: "Explore laboratory benches, school desks, office workstations, kitchens and custom cabinets.", cta: "Plan Your Space" },
      featuredRange: { title: "Featured range", body: "Looking for ABDOS tubes, tips or sample storage? Share a catalogue number or tell us the size and pack you need.", cta: "Explore ABDOS" },
      projects: { title: "Project gallery", body: "See how work surfaces, storage and seating fit together in finished rooms.", cta: "View Projects" },
      sendList: { title: "Have a list ready?", body: "Send your quantities, specifications and delivery city in one enquiry.", cta: "Upload Your List" },
    },
  },
  "about.company": {
    status: "PUBLISHED",
    en: {
      title: "About Albayan",
      paragraphs: [
        "Established in 2020 in Jeddah, Albayan Diamond Trading Est. supplies and services laboratory instruments and measuring tools. We also supply glassware, consumables and furniture for laboratories, schools, offices and homes.",
        "Our customers include pharmaceutical manufacturers, food and beverage producers, dairies, universities, research centres, hospitals and environmental monitoring laboratories.",
      ],
      visionTitle: "Vision",
      vision: "We aim to become a trusted international partner for research, education and industry by bringing reliable laboratory tools and well-designed workspaces together.",
      missionTitle: "Mission",
      mission: "We help customers match instruments, everyday supplies and furniture to their applications, budgets and available space. We support them from the first enquiry through product selection and after-sales service.",
    },
  },
  "rfq.copy": {
    status: "PUBLISHED",
    en: {
      title: "Request a quotation",
      intro: "Send us your list, specifications or drawing. We will review your request and contact you to confirm the details needed for a quotation.",
      successTitle: "Thank you.",
      success: "Your enquiry has reached our sales team.",
      error: "We could not send your request. Please try again or contact us by WhatsApp.",
      noResults: "Send us your item code",
    },
  },
  "lab.intro": {
    status: "PUBLISHED",
    en: { title: "Find products by application", body: "Use category pages if you know the task, or the brand index if you already have a preferred manufacturer." },
  },
  "projects.intro": {
    status: "PUBLISHED",
    en: { title: "Projects", body: "See how work surfaces, storage and seating fit together in finished rooms.", cta: "Ask for a Similar Project" },
  },
  // Not published until the business supplies approved text.
  "privacy.notice": { status: "DRAFT", en: { title: "Privacy notice", body: "" } },
};
