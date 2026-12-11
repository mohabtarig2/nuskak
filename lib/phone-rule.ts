import "server-only";
import { RuleError } from "./requests";
import { intlPhone, PHONE_ERROR } from "./phone";

/** يقرأ رقم هاتف من الفورم: لازم يكون مع رمز الدولة. يرجّع +XXXX أو null لو فاضي (وغير مطلوب) */
export function readPhone(raw: unknown, required = false, label = "رقم الهاتف"): string | null {
  const p = intlPhone(raw);
  if (p === false) throw new RuleError(`${label}: ${PHONE_ERROR}`);
  if (!p && required) throw new RuleError(`${label} مطلوب.`);
  return p;
}
