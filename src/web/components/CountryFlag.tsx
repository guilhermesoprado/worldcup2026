import { getCountryFlag } from "../lib/flags";

export function CountryFlag({
  countryName,
  className = ""
}: {
  countryName: string | null | undefined;
  className?: string;
}) {
  const flag = getCountryFlag(countryName);

  if (flag.imageUrl) {
    return (
      <img
        className={`flag-image ${className}`.trim()}
        src={flag.imageUrl}
        alt={`Bandeira de ${countryName ?? "seleção"}`}
        loading="lazy"
      />
    );
  }

  return <span className={`flag-mark ${className}`.trim()}>{flag.emoji}</span>;
}
