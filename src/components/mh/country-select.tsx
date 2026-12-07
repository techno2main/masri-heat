import { NativeSelect } from "@/components/ui/native-fields";
import { useMemo } from "react";
import { useStore } from "@/lib/store-context";

// ISO 3166-1 alpha-2. Keep the existing API convention of storing English country names.
const regions =
  "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW".split(
    " ",
  );

export function CountrySelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const { lang, t } = useStore((store) => ({ lang: store.state.lang, t: store.t }));
  const options = useMemo(() => {
    const english = new Intl.DisplayNames(["en"], { type: "region" });
    const local = new Intl.DisplayNames([lang], { type: "region" });
    const collator = new Intl.Collator(lang);
    return regions
      .map((code) => ({ code, value: english.of(code)!, label: local.of(code)! }))
      .sort((a, b) => collator.compare(a.label, b.label));
  }, [lang]);
  return (
    <NativeSelect
      id="country"
      className="h-11 w-full min-w-0 rounded-md border border-input bg-background px-3 text-base"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="" disabled>
        {t("profile.selectCountry")}
      </option>
      {value && !options.some((o) => o.value === value) && <option value={value}>{value}</option>}
      {options.map((o) => (
        <option key={o.code} value={o.value}>
          {o.label}
        </option>
      ))}
    </NativeSelect>
  );
}
