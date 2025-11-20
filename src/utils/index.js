const REFERRAL_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const REFERRAL_LENGTH = 8;

export function generateReferralCode() {
  let code = "";
  for (let i = 0; i < REFERRAL_LENGTH; i += 1) {
    const idx = Math.floor(Math.random() * REFERRAL_ALPHABET.length);
    code += REFERRAL_ALPHABET[idx];
  }
  return code;
}


