const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

/**
 * Gera uma key alfanumérica maiúscula com prefixo opcional.
 * Se houver prefixo: PREFIX-XXXXXXX
 * Se não houver: XXXXXXXXXXXX
 */
export function generateKey(prefix?: string, length = 10): string {
  let randomPart = "";
  for (let i = 0; i < length; i++) {
    randomPart += CHARS[Math.floor(Math.random() * CHARS.length)];
  }
  
  if (prefix && prefix.trim() !== "") {
    return `${prefix.trim().toUpperCase()}-${randomPart}`;
  }
  
  return randomPart;
}

/**
 * Gera múltiplas keys únicas, verificando colisões com o conjunto existente.
 */
export function generateKeys(
  count: number, 
  existingKeys: Set<string> = new Set(), 
  prefix?: string
): string[] {
  const keys: string[] = [];
  const attempts = count * 20;
  let i = 0;
  while (keys.length < count && i < attempts) {
    const key = generateKey(prefix);
    if (!existingKeys.has(key) && !keys.includes(key)) {
      keys.push(key);
    }
    i++;
  }
  return keys;
}

/**
 * Calcula a data de expiração baseada na data de ativação + dias de duração + dias extras.
 */
export function calculateExpiry(activatedAt: Date, durationDays: number, extraDays = 0): Date {
  const expiry = new Date(activatedAt);
  expiry.setDate(expiry.getDate() + durationDays + extraDays);
  return expiry;
}

/**
 * Verifica se uma key está expirada com base na data de expiração.
 */
export function isKeyExpired(expiresAt: Date | null): boolean {
  if (!expiresAt) return false;
  return new Date() > expiresAt;
}
