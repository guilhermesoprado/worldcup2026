export type GroupCode =
  | "A"
  | "B"
  | "C"
  | "D"
  | "E"
  | "F"
  | "G"
  | "H"
  | "I"
  | "J"
  | "K"
  | "L";

export type Phase =
  | "GROUP_STAGE"
  | "ROUND_OF_32"
  | "ROUND_OF_16"
  | "QUARTERFINAL"
  | "SEMIFINAL"
  | "THIRD_PLACE"
  | "FINAL";

export type SeedTeam = {
  cartoleiroName: string;
  countryName: string;
  cartolaTeamName: string;
  cartolaTeamId: number;
  groupCode: GroupCode;
  groupPosition: number;
};

export const GROUP_CODES: GroupCode[] = [
  "A",
  "B",
  "C",
  "D",
  "E",
  "F",
  "G",
  "H",
  "I",
  "J",
  "K",
  "L"
];

export const GROUP_MATCH_PATTERNS = [
  { roundNumber: 1, homePosition: 1, awayPosition: 2 },
  { roundNumber: 1, homePosition: 3, awayPosition: 4 },
  { roundNumber: 2, homePosition: 1, awayPosition: 3 },
  { roundNumber: 2, homePosition: 4, awayPosition: 2 },
  { roundNumber: 3, homePosition: 4, awayPosition: 1 },
  { roundNumber: 3, homePosition: 2, awayPosition: 3 }
] as const;

export const ROUND_OF_32_SLOTS = [
  { bracketSlot: "M73", homeLabel: "2A", awayLabel: "2B" },
  { bracketSlot: "M74", homeLabel: "1E", awayLabel: "3A/B/C/D/F" },
  { bracketSlot: "M75", homeLabel: "1F", awayLabel: "2C" },
  { bracketSlot: "M76", homeLabel: "1C", awayLabel: "2F" },
  { bracketSlot: "M77", homeLabel: "1I", awayLabel: "3C/D/F/G/H" },
  { bracketSlot: "M78", homeLabel: "2E", awayLabel: "2I" },
  { bracketSlot: "M79", homeLabel: "1A", awayLabel: "3C/E/F/H/I" },
  { bracketSlot: "M80", homeLabel: "1L", awayLabel: "3E/H/I/J/K" },
  { bracketSlot: "M81", homeLabel: "1D", awayLabel: "3B/E/F/I/J" },
  { bracketSlot: "M82", homeLabel: "1G", awayLabel: "3A/E/H/I/J" },
  { bracketSlot: "M83", homeLabel: "2K", awayLabel: "2L" },
  { bracketSlot: "M84", homeLabel: "1H", awayLabel: "2J" },
  { bracketSlot: "M85", homeLabel: "1B", awayLabel: "3E/F/G/I/J" },
  { bracketSlot: "M86", homeLabel: "2D", awayLabel: "2G" },
  { bracketSlot: "M87", homeLabel: "1J", awayLabel: "2H" },
  { bracketSlot: "M88", homeLabel: "1K", awayLabel: "3D/E/I/J/L" }
] as const;

export const SEEDED_TEAMS: SeedTeam[] = [
  { cartoleiroName: "ALAN JUNIOR", countryName: "África do Sul", cartolaTeamName: "ALL BLACKS C.R.F", cartolaTeamId: 50235319, groupCode: "A", groupPosition: 2 },
  { cartoleiroName: "Alex Melo", countryName: "Alemanha", cartolaTeamName: "AdmGpi-FC", cartolaTeamId: 848616, groupCode: "E", groupPosition: 1 },
  { cartoleiroName: "Angel Emir", countryName: "Arábia Saudita", cartolaTeamName: "Pangatirumiruaru F.C", cartolaTeamId: 47684449, groupCode: "H", groupPosition: 2 },
  { cartoleiroName: "Angello de Jesus", countryName: "Argélia", cartolaTeamName: "Goldphoenixxx", cartolaTeamId: 49049903, groupCode: "J", groupPosition: 2 },
  { cartoleiroName: "Ary", countryName: "Argentina", cartolaTeamName: "Flucamaleão", cartolaTeamId: 26148093, groupCode: "J", groupPosition: 1 },
  { cartoleiroName: "Augusto", countryName: "Austrália", cartolaTeamName: "Rodrigues Dostoievski FC", cartolaTeamId: 21911314, groupCode: "D", groupPosition: 3 },
  { cartoleiroName: "Braz", countryName: "Áustria", cartolaTeamName: "INSANOS22 FC", cartolaTeamId: 21166384, groupCode: "J", groupPosition: 3 },
  { cartoleiroName: "Brena Castro", countryName: "Bélgica", cartolaTeamName: "Sport Club Coquinha Geladaa", cartolaTeamId: 21252257, groupCode: "G", groupPosition: 1 },
  { cartoleiroName: "Bruno Pinheiro", countryName: "Bósnia e Herzegovina", cartolaTeamName: "Inazuma bk fc", cartolaTeamId: 8947926, groupCode: "B", groupPosition: 2 },
  { cartoleiroName: "Bruno Santos", countryName: "Brasil", cartolaTeamName: "CR.bruvas.VG", cartolaTeamId: 11885204, groupCode: "C", groupPosition: 1 },
  { cartoleiroName: "BUENOy", countryName: "Cabo Verde", cartolaTeamName: "King Bueno", cartolaTeamId: 51093439, groupCode: "H", groupPosition: 3 },
  { cartoleiroName: "Bussunda", countryName: "Canadá", cartolaTeamName: "Tabajara Team", cartolaTeamId: 51316752, groupCode: "B", groupPosition: 1 },
  { cartoleiroName: "CLECYO TADEU", countryName: "Catar", cartolaTeamName: "CTNFC", cartolaTeamId: 1868920, groupCode: "B", groupPosition: 3 },
  { cartoleiroName: "Daniel Alves", countryName: "Colômbia", cartolaTeamName: "FlaCaixa", cartolaTeamId: 3804100, groupCode: "K", groupPosition: 4 },
  { cartoleiroName: "Davi", countryName: "Coreia do Sul", cartolaTeamName: "LOSS CLUB FC", cartolaTeamId: 50937109, groupCode: "A", groupPosition: 3 },
  { cartoleiroName: "Elcius Ferreira", countryName: "Costa do Marfim", cartolaTeamName: "Flu Paraiba FC", cartolaTeamId: 10348841, groupCode: "E", groupPosition: 3 },
  { cartoleiroName: "Euller Seguros", countryName: "Croácia", cartolaTeamName: "EULLER SEGUROS FC", cartolaTeamId: 17893306, groupCode: "L", groupPosition: 2 },
  { cartoleiroName: "Elvan Leão", countryName: "Curaçao", cartolaTeamName: "EL Engenharia", cartolaTeamId: 3494253, groupCode: "E", groupPosition: 2 },
  { cartoleiroName: "Flávio Leão", countryName: "Egito", cartolaTeamName: "Verdao-Gpi", cartolaTeamId: 25698150, groupCode: "G", groupPosition: 2 },
  { cartoleiroName: "Flávio Leão", countryName: "Equador", cartolaTeamName: "Camaleão do Sul FL", cartolaTeamId: 280, groupCode: "E", groupPosition: 4 },
  { cartoleiroName: "Gabriel", countryName: "Escócia", cartolaTeamName: "MinhaEsposaDeixouFC", cartolaTeamId: 51316876, groupCode: "C", groupPosition: 4 },
  { cartoleiroName: "Hiago", countryName: "Espanha", cartolaTeamName: "FC Loucura", cartolaTeamId: 51335700, groupCode: "H", groupPosition: 1 },
  { cartoleiroName: "Higor Silva", countryName: "Estados Unidos", cartolaTeamName: "Inimigos Da Bola FC", cartolaTeamId: 51335005, groupCode: "D", groupPosition: 1 },
  { cartoleiroName: "Iago Valcacer", countryName: "França", cartolaTeamName: "Valcacer CFC", cartolaTeamId: 47712537, groupCode: "I", groupPosition: 1 },
  { cartoleiroName: "Isaque Alencar", countryName: "Gana", cartolaTeamName: "PikudosFC", cartolaTeamId: 51319971, groupCode: "L", groupPosition: 3 },
  { cartoleiroName: "Jairan Bandeira", countryName: "Haiti", cartolaTeamName: "BandeirasFC", cartolaTeamId: 25588062, groupCode: "C", groupPosition: 3 },
  { cartoleiroName: "João Calixto", countryName: "Holanda", cartolaTeamName: "MTAC_FUTEBOL_CLUBE", cartolaTeamId: 11011243, groupCode: "F", groupPosition: 1 },
  { cartoleiroName: "Jonas Aguiar", countryName: "Inglaterra", cartolaTeamName: "Locomotiva SEP FC", cartolaTeamId: 8533101, groupCode: "L", groupPosition: 1 },
  { cartoleiroName: "Jorge Henrique", countryName: "Irã", cartolaTeamName: "Spartanos GPI", cartolaTeamId: 6498420, groupCode: "G", groupPosition: 3 },
  { cartoleiroName: "Kaio Felipe", countryName: "Iraque", cartolaTeamName: "20te Comer FC", cartolaTeamId: 18393254, groupCode: "I", groupPosition: 3 },
  { cartoleiroName: "Kaio Felipe Reis", countryName: "Japão", cartolaTeamName: "Bonde da Unção", cartolaTeamId: 51319936, groupCode: "F", groupPosition: 2 },
  { cartoleiroName: "Kevynn Teixeira", countryName: "Jordânia", cartolaTeamName: "La Bestia Negra Esporte Club", cartolaTeamId: 1420273, groupCode: "J", groupPosition: 4 },
  { cartoleiroName: "Luiz Fernando", countryName: "Marrocos", cartolaTeamName: "Karta city", cartolaTeamId: 29523428, groupCode: "C", groupPosition: 2 },
  { cartoleiroName: "Luiz Felipe", countryName: "México", cartolaTeamName: "Porco Milionário FC", cartolaTeamId: 50988454, groupCode: "A", groupPosition: 1 },
  { cartoleiroName: "Markus Vinícius", countryName: "Noruega", cartolaTeamName: "Camisa Verde", cartolaTeamId: 2171766, groupCode: "I", groupPosition: 4 },
  { cartoleiroName: "Mateus Maximino", countryName: "Nova Zelândia", cartolaTeamName: "MxSports Fc", cartolaTeamId: 811729, groupCode: "G", groupPosition: 4 },
  { cartoleiroName: "Matheus Rodrigues", countryName: "Panamá", cartolaTeamName: "EL Fênix F.C", cartolaTeamId: 6046227, groupCode: "L", groupPosition: 4 },
  { cartoleiroName: "Mikeyas Rodrigues", countryName: "Paraguai", cartolaTeamName: "San Rodrigues Footbaal club", cartolaTeamId: 7281771, groupCode: "D", groupPosition: 2 },
  { cartoleiroName: "Mister Jesus", countryName: "Portugal", cartolaTeamName: "Flamengo Libertadores2019", cartolaTeamId: 25640313, groupCode: "K", groupPosition: 1 },
  { cartoleiroName: "Pablo", countryName: "RD Congo", cartolaTeamName: "F.C. BAYEN DE MADRID", cartolaTeamId: 3187198, groupCode: "K", groupPosition: 2 },
  { cartoleiroName: "Pablo Donizete", countryName: "República Tcheca", cartolaTeamName: "Real Escalado FC", cartolaTeamId: 402600, groupCode: "A", groupPosition: 4 },
  { cartoleiroName: "Robson Aguiar", countryName: "Senegal", cartolaTeamName: "AGROCAMPO 3312 4309 GPI", cartolaTeamId: 9747076, groupCode: "I", groupPosition: 2 },
  { cartoleiroName: "Rodolfo", countryName: "Suécia", cartolaTeamName: "Rorintias", cartolaTeamId: 51006662, groupCode: "F", groupPosition: 3 },
  { cartoleiroName: "Sávio Barbosa", countryName: "Suíça", cartolaTeamName: "Método Acústica", cartolaTeamId: 44815445, groupCode: "B", groupPosition: 4 },
  { cartoleiroName: "Sávio Santos", countryName: "Tunísia", cartolaTeamName: "Labregada FC", cartolaTeamId: 202201, groupCode: "F", groupPosition: 4 },
  { cartoleiroName: "Tayllon", countryName: "Turquia", cartolaTeamName: "Pro Ghast", cartolaTeamId: 49517627, groupCode: "D", groupPosition: 4 },
  { cartoleiroName: "Vagner Alves", countryName: "Uruguai", cartolaTeamName: "YMT10", cartolaTeamId: 18808833, groupCode: "H", groupPosition: 4 },
  { cartoleiroName: "Walter Luis", countryName: "Uzbequistão", cartolaTeamName: "GurupiEC", cartolaTeamId: 14831930, groupCode: "K", groupPosition: 3 }
];
