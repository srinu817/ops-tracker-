import { useEffect, useState } from "react";
import { formatDate, parseDateDDMMYYYY } from "../utils/dateFormat";

export default function DdMmDateInput({
  value = "",
  onChange,
  name,
  required,
  className,
  placeholder = "DD/MM/YYYY",
}) {
  const [displayValue, setDisplayValue] = useState(formatDate(value));

  useEffect(() => {
    setDisplayValue(formatDate(value));
  }, [value]);

  function handleChange(event) {
    let next = event.target.value.replace(/[^\d/]/g, "");

    if (next.length === 2 && !next.includes("/")) next += "/";
    if (next.length === 5 && next.split("/").length === 2) next += "/";
    if (next.length > 10) next = next.slice(0, 10);

    setDisplayValue(next);

    if (/^\d{2}\/\d{2}\/\d{4}$/.test(next)) {
      onChange?.({
        target: {
          name,
          value: parseDateDDMMYYYY(next),
        },
      });
    } else if (next === "") {
      onChange?.({
        target: {
          name,
          value: "",
        },
      });
    }
  }

  return (
    <input
      type="text"
      inputMode="numeric"
      name={name}
      className={className}
      value={displayValue}
      placeholder={placeholder}
      required={required}
      onChange={handleChange}
      onBlur={() => setDisplayValue(formatDate(value))}
      aria-label={placeholder}
    />
  );
}
