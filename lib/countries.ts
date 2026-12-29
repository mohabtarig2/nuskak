/** رمز العلم (حرفين) لكل دولة: الأعلام في public/flags */
const ISO: Record<string, string> = {"Sudan":"sd","Saudi Arabia":"sa","UAE Emirates":"ae","Egypt":"eg","Qatar":"qa","Kuwait":"kw","Bahrain":"bh","Oman":"om","Yemen":"ye","Jordan":"jo","Iraq":"iq","Syria":"sy","Lebanon":"lb","Palestine":"ps","Libya":"ly","Tunisia":"tn","Algeria":"dz","Morocco":"ma","Mauritania":"mr","South Sudan":"ss","Eritrea":"er","Ethiopia":"et","Somalia":"so","Djibouti":"dj","Chad":"td","Niger":"ne","Nigeria":"ng","Kenya":"ke","Uganda":"ug","Tanzania":"tz","Turkey":"tr","Pakistan":"pk","India":"in","Bangladesh":"bd","Indonesia":"id","Malaysia":"my","United Kingdom UK":"gb","United States USA":"us","Canada":"ca","Germany":"de","France":"fr","Australia":"au"};

/** قائمة الدول للاختيار بالبحث (الاسم العربي + الإنجليزي للبحث) */
export const COUNTRIES: { value: string; label: string; hint: string; flag: string }[] = [
  ["السودان", "Sudan"], ["المملكة العربية السعودية", "Saudi Arabia"], ["الإمارات العربية المتحدة", "UAE Emirates"], ["مصر", "Egypt"],
  ["قطر", "Qatar"], ["الكويت", "Kuwait"], ["البحرين", "Bahrain"], ["سلطنة عُمان", "Oman"], ["اليمن", "Yemen"], ["الأردن", "Jordan"],
  ["العراق", "Iraq"], ["سوريا", "Syria"], ["لبنان", "Lebanon"], ["فلسطين", "Palestine"], ["ليبيا", "Libya"], ["تونس", "Tunisia"],
  ["الجزائر", "Algeria"], ["المغرب", "Morocco"], ["موريتانيا", "Mauritania"], ["جنوب السودان", "South Sudan"], ["إريتريا", "Eritrea"],
  ["إثيوبيا", "Ethiopia"], ["الصومال", "Somalia"], ["جيبوتي", "Djibouti"], ["تشاد", "Chad"], ["النيجر", "Niger"], ["نيجيريا", "Nigeria"],
  ["كينيا", "Kenya"], ["أوغندا", "Uganda"], ["تنزانيا", "Tanzania"], ["تركيا", "Turkey"], ["باكستان", "Pakistan"], ["الهند", "India"],
  ["بنغلاديش", "Bangladesh"], ["إندونيسيا", "Indonesia"], ["ماليزيا", "Malaysia"], ["المملكة المتحدة", "United Kingdom UK"],
  ["الولايات المتحدة", "United States USA"], ["كندا", "Canada"], ["ألمانيا", "Germany"], ["فرنسا", "France"], ["أستراليا", "Australia"],
].map(([label, hint]) => ({ value: label, label, hint, flag: ISO[hint] ?? "" }));

