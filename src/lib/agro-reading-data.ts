import 'server-only';
export const AGRO_A1_TEXT="My name is Marina. I am from Lavras, Brazil. I am an agronomy student, and I visit farms to learn about agriculture.\n\nToday, I am on a coffee farm. The farmer is Paulo. He grows coffee and works with a small team. The farm has fields, plants, and good soil.\n\nWorkers plant young coffee trees, check the leaves, and harvest coffee when it is ready. Paulo also talks about corn and soybeans.\n\nDifferent farms grow different crops. I like learning about farming because I want to work with farmers.\n\nAt the end of the visit, I say, “Thank you. Nice to meet you!”";
export const AGRO_A2_TEXT="Marina is visiting an agricultural training event in Minas Gerais. She studies agronomy and wants to understand how farms operate.\n\nHer first visit is to a coffee farm, where workers monitor the crop, care for the soil, and harvest coffee during the appropriate season. The next farm produces soybeans and corn. Its team uses tractors to prepare fields and transport supplies.\n\nMarina notices that farmers may grow different crops, but they all need to plan their work, manage resources, and communicate with other people.\n\nShe introduces herself to each farm manager, explains her studies, and asks what the team does during the growing season.\n\nThe visits help her connect classroom vocabulary with real agricultural work.";

export const AGRO_SCENES=[
 {title:'A Coffee Farm',sub:'Monitoring the crop',note:'Workers check plant health and harvest coffee during the appropriate season.',slot:'a1-coffee' as const},
 {title:'A Soybean and Corn Farm',sub:'Planning and preparation',note:'The team uses tractors to prepare fields and transport supplies.',slot:'a2-mixed-farms' as const},
 {title:'Different Farms, Shared Work',sub:'Learning from people',note:'Farmers plan, manage resources and communicate across crops.',slot:'a2-photo-story' as const}
];

export const AGRO_READING_TEXTS={A1:AGRO_A1_TEXT,A2:AGRO_A2_TEXT};
