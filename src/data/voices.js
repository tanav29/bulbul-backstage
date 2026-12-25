// Pro recommendations from the guide linked in README. The REST speaker enum
// also includes v3 and 39 Flash-only additions. Cross-checked with SDK 1.1.25,
// the final speaker list before those additions. Keep this snapshot explicit.
export const recommendations = {
  "Horror & suspense": [
    "mukul_hi_suspense", "rustom_en_suspense", "aravind_ta_suspense",
    "varun_en_suspense", "bimal_bn_suspense", "shubh_hi_stories_mixed",
  ],
  "Romance": [
    "sanchita_hi_romantic", "ishita_enhi_companion", "chandrika_en_stories",
    "ratan_hi_latenight", "simran_hi_latenight", "neha_en_latenight",
  ],
  "Whispers & soft speech": [
    "simran_hi_latenight", "ratan_hi_latenight_warm", "chandrika_en_stories",
    "ratan_hi_latenight", "roopa_hi_narration", "sanchita_enhi_companion",
    "neha_en_latenight",
  ],
  "Children & cartoons": [
    "chhavi_hi_kids", "kunal_hi_kids", "ashok_hi_character",
    "ritu_hi_kids", "advait_hi_character", "nupur_en_kids",
  ],
  "Devotional stories": [
    "girish_hi_devotional", "nachiket_hi_devotional", "ratan_hi_devotional",
    "mani_hi_devotional", "ishita_hi_devotional", "shubh_hi_devotional",
  ],
  "Documentaries": [
    "anand_hi_documentary", "mahesh_hi_documentary", "ratan_hi_documentary",
    "simran_hi_narration", "girish_en_documentary", "shubh_en_narration",
  ],
  "Advertising": [
    "ishita_hi_ads_informal", "shubh_hi_ads", "sunny_hi_ads",
    "ritu_hi_ads_informal", "sanchita_hi_ads_formal", "mukul_hi_ads",
    "varun_en_ads",
  ],
  "Hosting": [
    "aryaman_hi_ads", "ratan_hi_social", "nachiket_en_ads",
    "varun_en_ads", "ishita_hi_ads", "simran_en_ads",
  ],
  "Social media": [
    "rehan_hi_social", "shalini_hi_social", "chirag_hi_social",
    "ritu_hi_social_lively", "sunny_hi_reels", "vipul_hi_social",
    "suhani_hi_social", "ojas_en_social",
  ],
  "News": [
    "ashok_hi_news", "shreya_hi_news", "anand_hi_news",
    "simran_hi_news", "simran_hi_news_breaking",
  ],
  "Conversation & podcasts": [
    "ritu_hi_conversation", "simran_hi_conversation", "mohit_hi_conversational",
    "sarika_hi_conversation", "roopa_hi_conversational", "dev_en_conversational",
    "deven_en_conversation",
  ],
  "Sports": [
    "ratan_hi_sports", "ashwin_en_sports_energetic", "ashwin_en_sports",
    "shubh_en_sports",
  ],
  "Education": [
    "shruti_hi_edtech", "ishita_hi_edtech", "ritu_hi_edtech",
    "sanchita_hi_edtech", "payal_en_edtech", "shabana_en_edtech",
    "kalpit_en_edtech",
  ],
  "Customer support": [
    "ishita_enhi_customer_expressive", "aarti_hi_customer", "ratan_hi_customer_expressive",
    "aparna_hi_customer", "ritu_hi_customer_warm", "neha_en_customer",
    "simran_en_customer", "ishita_en_customer",
  ],
  "Finance & insurance": [
    "ishita_hi_banking", "shubh_enhi_banking", "simran_enhi_banking_expressive",
    "ritu_hi_banking", "sanchita_hi_banking", "ritu_hi_insurance",
    "sanchita_en_insurance",
  ],
  "Payment reminders": [
    "roopa_hi_recovery", "ratan_hi_recovery", "simran_hi_recovery",
    "shubh_en_recovery", "rohan_en_recovery", "dev_en_recovery",
    "simran_en_recovery",
  ],
  "Sales": [
    "tarun_hi_sales", "simran_hi_sales", "ritu_hi_sales",
    "simran_en_sales",
  ],
  "Phone menus & assistants": [
    "simran_hi_assistant", "sanchita_hi_assistant", "sanchita_hi_interview",
    "sanchita_hi_feedback",
  ],
  "Companions": [
    "aparna_en_companion", "roopa_hi_companion", "suman_hi_companion",
    "shalini_hi_companion", "shubh_enhi_companion", "simran_en_therapist",
  ],
  "Marathi narration": [
    "mrunal_mr_narration", "mukul_mr_stories",
  ],
  "Tamil narration": [
    "gokul_ta_narration",
  ],
  "Telugu narration": [
    "kavitha_te_narration", "tarun_te_narration",
  ],
  "Kannada narration": [
    "suchitra_kn_narration",
  ],
  "Punjabi narration": [
    "harpreet_pa_narration",
  ],
};

const otherVoices = [
  "arnab_bn_conversation", "roopa_bn_conversational", "aditi_en_stories",
  "aparna_en_edtech", "ishita_en_medical", "ishita_en_numbers",
  "ishita_en_social", "ishita_en_stories", "ritu_en_edtech",
  "ritu_en_latenight", "ritu_en_medical", "ritu_en_reels",
  "roopa_en_conversational", "sanchita_en_companion", "sanchita_en_recovery",
  "sanchita_en_market", "sanchita_en_social", "shalini_en_companion",
  "shalini_en_customer", "shubh_en_numbers", "shubh_en_ads",
  "shubh_en_audiobook", "shubh_en_narration_gentle", "simran_en_narration",
  "simran_en_automobile", "simran_en_conversation", "simran_en_edtech",
  "simran_en_edtech_bot", "sunny_en_social", "zarina_en_conversation",
  "amelia_en_conversational", "sophia_en_conversational", "girish_en_devotional",
  "sarang_en_narration", "ishita_enhi_customer", "shalini_enhi_companion",
  "shalini_enhi_customer", "shubh_enhi_ads", "simran_enhi_companion",
  "simran_enhi_customer", "sunny_enhi_customer", "bhavik_gu_conversation",
  "pooja_gu_conversational", "pooja_gu_customer", "aayan_hi_conversational",
  "amit_hi_conversational", "ashutosh_hi_conversational", "kabir_hi_conversational",
  "kavya_hi_conversational", "manan_hi_conversational", "rahul_hi_conversational",
  "sumit_hi_conversational", "aditya_hi_conversational", "aditya_hi_sales",
  "aparna_hi_kyc", "ishita_hi_numbers", "ishita_hi_social",
  "mani_hi_conversational", "priya_hi_recovery", "ritu_hi_customer_utility",
  "ritu_hi_customer", "ritu_hi_ads_formal", "ritu_hi_edtech_bot",
  "ritu_hi_medical", "ritu_hi_reels", "ritu_hi_social",
  "roopa_hi_market", "sanchita_hi_ads_informal", "sanchita_hi_market",
  "sanchita_hi_social", "sanchita_hi_kyc", "shreya_hi_conversational",
  "shubh_hi_customer", "shubh_hi_ecomm", "shubh_hi_recovery",
  "shubh_hi_stories_dramatic", "simran_hi_automobile", "simran_hi_social_energetic",
  "simran_hi_social_excited", "suchitra_hi_ecomm", "tarun_hi_conversational",
  "chaitra_hi_customer", "shilpa_hi_narration", "tanya_hi_narration",
  "vaibhav_hi_social", "vandana_hi_ecomm", "chaitra_kn_conversation",
  "chaitra_kn_narration", "chetan_kn_conversation", "ishita_mr_conversational",
  "neha_mr_narration", "nilesh_mr_conversation", "ritu_mr_insurance",
  "ritu_mr_narration", "rupali_mr_stories", "soham_mr_narration",
  "anand_pa_conversation", "anand_pa_customer", "jaspal_pa_banking",
  "aravind_ta_ads", "vijay_ta_narration", "kavitha_te_conversation",
  "pooja_te_conversation",
];

export const proVoices = new Set([...Object.values(recommendations).flat(), ...otherVoices]);
