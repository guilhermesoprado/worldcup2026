type FlagConfig = {
  imageUrl?: string;
  emoji: string;
};

const countryFlags: Record<string, FlagConfig> = {
  "África do Sul": { imageUrl: "https://flagcdn.com/w80/za.png", emoji: "🇿🇦" },
  Alemanha: { imageUrl: "https://flagcdn.com/w80/de.png", emoji: "🇩🇪" },
  "Arábia Saudita": { imageUrl: "https://flagcdn.com/w80/sa.png", emoji: "🇸🇦" },
  Argélia: { imageUrl: "https://flagcdn.com/w80/dz.png", emoji: "🇩🇿" },
  Argentina: { imageUrl: "https://flagcdn.com/w80/ar.png", emoji: "🇦🇷" },
  Austrália: { imageUrl: "https://flagcdn.com/w80/au.png", emoji: "🇦🇺" },
  Áustria: { imageUrl: "https://flagcdn.com/w80/at.png", emoji: "🇦🇹" },
  Bélgica: { imageUrl: "https://flagcdn.com/w80/be.png", emoji: "🇧🇪" },
  "Bósnia e Herzegovina": { imageUrl: "https://flagcdn.com/w80/ba.png", emoji: "🇧🇦" },
  Brasil: { imageUrl: "https://flagcdn.com/w80/br.png", emoji: "🇧🇷" },
  "Cabo Verde": { imageUrl: "https://flagcdn.com/w80/cv.png", emoji: "🇨🇻" },
  Canadá: { imageUrl: "https://flagcdn.com/w80/ca.png", emoji: "🇨🇦" },
  Catar: { imageUrl: "https://flagcdn.com/w80/qa.png", emoji: "🇶🇦" },
  Colômbia: { imageUrl: "https://flagcdn.com/w80/co.png", emoji: "🇨🇴" },
  "Coreia do Sul": { imageUrl: "https://flagcdn.com/w80/kr.png", emoji: "🇰🇷" },
  "Costa do Marfim": { imageUrl: "https://flagcdn.com/w80/ci.png", emoji: "🇨🇮" },
  Croácia: { imageUrl: "https://flagcdn.com/w80/hr.png", emoji: "🇭🇷" },
  Curaçao: { imageUrl: "https://flagcdn.com/w80/cw.png", emoji: "🇨🇼" },
  Egito: { imageUrl: "https://flagcdn.com/w80/eg.png", emoji: "🇪🇬" },
  Equador: { imageUrl: "https://flagcdn.com/w80/ec.png", emoji: "🇪🇨" },
  Escócia: {
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/commons/1/10/Flag_of_Scotland.svg",
    emoji: "🏴"
  },
  Espanha: { imageUrl: "https://flagcdn.com/w80/es.png", emoji: "🇪🇸" },
  "Estados Unidos": { imageUrl: "https://flagcdn.com/w80/us.png", emoji: "🇺🇸" },
  França: { imageUrl: "https://flagcdn.com/w80/fr.png", emoji: "🇫🇷" },
  Gana: { imageUrl: "https://flagcdn.com/w80/gh.png", emoji: "🇬🇭" },
  Haiti: { imageUrl: "https://flagcdn.com/w80/ht.png", emoji: "🇭🇹" },
  Holanda: { imageUrl: "https://flagcdn.com/w80/nl.png", emoji: "🇳🇱" },
  Inglaterra: {
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/en/b/be/Flag_of_England.svg",
    emoji: "🏴"
  },
  Irã: { imageUrl: "https://flagcdn.com/w80/ir.png", emoji: "🇮🇷" },
  Iraque: { imageUrl: "https://flagcdn.com/w80/iq.png", emoji: "🇮🇶" },
  Japão: { imageUrl: "https://flagcdn.com/w80/jp.png", emoji: "🇯🇵" },
  Jordânia: { imageUrl: "https://flagcdn.com/w80/jo.png", emoji: "🇯🇴" },
  Marrocos: { imageUrl: "https://flagcdn.com/w80/ma.png", emoji: "🇲🇦" },
  México: { imageUrl: "https://flagcdn.com/w80/mx.png", emoji: "🇲🇽" },
  Noruega: { imageUrl: "https://flagcdn.com/w80/no.png", emoji: "🇳🇴" },
  "Nova Zelândia": { imageUrl: "https://flagcdn.com/w80/nz.png", emoji: "🇳🇿" },
  Panamá: { imageUrl: "https://flagcdn.com/w80/pa.png", emoji: "🇵🇦" },
  Paraguai: { imageUrl: "https://flagcdn.com/w80/py.png", emoji: "🇵🇾" },
  Portugal: { imageUrl: "https://flagcdn.com/w80/pt.png", emoji: "🇵🇹" },
  "RD Congo": { imageUrl: "https://flagcdn.com/w80/cd.png", emoji: "🇨🇩" },
  "República Tcheca": { imageUrl: "https://flagcdn.com/w80/cz.png", emoji: "🇨🇿" },
  Senegal: { imageUrl: "https://flagcdn.com/w80/sn.png", emoji: "🇸🇳" },
  Suécia: { imageUrl: "https://flagcdn.com/w80/se.png", emoji: "🇸🇪" },
  Suíça: { imageUrl: "https://flagcdn.com/w80/ch.png", emoji: "🇨🇭" },
  Tunísia: { imageUrl: "https://flagcdn.com/w80/tn.png", emoji: "🇹🇳" },
  Turquia: { imageUrl: "https://flagcdn.com/w80/tr.png", emoji: "🇹🇷" },
  Uruguai: { imageUrl: "https://flagcdn.com/w80/uy.png", emoji: "🇺🇾" },
  Uzbequistão: { imageUrl: "https://flagcdn.com/w80/uz.png", emoji: "🇺🇿" }
};

export function getCountryFlag(countryName: string | null | undefined) {
  if (!countryName) {
    return { imageUrl: undefined, emoji: "🏳️" };
  }

  return countryFlags[countryName] ?? { imageUrl: undefined, emoji: "🏳️" };
}
