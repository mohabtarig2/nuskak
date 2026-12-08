/** قائمة الدول للاختيار بالبحث (الاسم العربي + الإنجليزي للبحث) */
export const COUNTRIES: { value: string; label: string; hint: string }[] = [
  ["السودان", "Sudan"], ["المملكة العربية السعودية", "Saudi Arabia"], ["الإمارات العربية المتحدة", "UAE Emirates"], ["مصر", "Egypt"],
  ["قطر", "Qatar"], ["الكويت", "Kuwait"], ["البحرين", "Bahrain"], ["سلطنة عُمان", "Oman"], ["اليمن", "Yemen"], ["الأردن", "Jordan"],
  ["العراق", "Iraq"], ["سوريا", "Syria"], ["لبنان", "Lebanon"], ["فلسطين", "Palestine"], ["ليبيا", "Libya"], ["تونس", "Tunisia"],
  ["الجزائر", "Algeria"], ["المغرب", "Morocco"], ["موريتانيا", "Mauritania"], ["جنوب السودان", "South Sudan"], ["إريتريا", "Eritrea"],
  ["إثيوبيا", "Ethiopia"], ["الصومال", "Somalia"], ["جيبوتي", "Djibouti"], ["تشاد", "Chad"], ["النيجر", "Niger"], ["نيجيريا", "Nigeria"],
  ["كينيا", "Kenya"], ["أوغندا", "Uganda"], ["تنزانيا", "Tanzania"], ["تركيا", "Turkey"], ["باكستان", "Pakistan"], ["الهند", "India"],
  ["بنغلاديش", "Bangladesh"], ["إندونيسيا", "Indonesia"], ["ماليزيا", "Malaysia"], ["المملكة المتحدة", "United Kingdom UK"],
  ["الولايات المتحدة", "United States USA"], ["كندا", "Canada"], ["ألمانيا", "Germany"], ["فرنسا", "France"], ["أستراليا", "Australia"],
].map(([label, hint]) => ({ value: label, label, hint }));
