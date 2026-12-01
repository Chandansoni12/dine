export function normalizePhoneNumber(raw: string): string {
  const cleaned = raw.trim().replace(/[\s\-()]/g, '');
  if (!cleaned) return '';

  // Handle +91XXXXXXXXXX or 0XXXXXXXXXX or 10-digit Indian mobile
  const digitsOnly = cleaned.replace(/\D/g, '');
  if (cleaned.startsWith('+')) {
    if (cleaned.startsWith('+91') && digitsOnly.length === 12) {
      const local = digitsOnly.slice(2);
      return `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
    }
    return `+${digitsOnly}`;
  }

  if (digitsOnly.length === 12 && digitsOnly.startsWith('91')) {
    const local = digitsOnly.slice(2);
    return `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
  }

  const withoutLeadingZero = digitsOnly.replace(/^0+/, '');
  if (withoutLeadingZero.length === 10) {
    return `+91 ${withoutLeadingZero.slice(0, 5)} ${withoutLeadingZero.slice(5)}`;
  }

  return cleaned;
}

export function validatePhoneInput(raw: string): { valid: boolean; normalized: string; error?: string } {
  const normalized = normalizePhoneNumber(raw);
  const digits = normalized.replace(/\D/g, '');

  if (digits.length < 10 || digits.length > 15) {
    return {
      valid: false,
      normalized,
      error: 'Enter a valid 10-digit mobile number (or include country code).',
    };
  }

  // If 10-digit Indian number (+91 XXXXX XXXXX), enforce realistic mobile prefix (6-9)
  if (digits.length === 12 && digits.startsWith('91')) {
    const firstDigit = digits[2];
    if (!['6', '7', '8', '9'].includes(firstDigit)) {
      return {
        valid: false,
        normalized,
        error: 'Indian mobile numbers must start with 6, 7, 8, or 9.',
      };
    }
  }

  return { valid: true, normalized };
}

export function validateNameInput(raw: string): { valid: boolean; cleaned: string; error?: string } {
  const cleaned = raw.replace(/\s+/g, ' ').trim();
  if (cleaned.length < 2 || cleaned.length > 50) {
    return { valid: false, cleaned, error: 'Name must be between 2 and 50 characters.' };
  }
  if (/^\d+$/.test(cleaned)) {
    return { valid: false, cleaned, error: 'Please enter a valid name (not numbers only).' };
  }
  return { valid: true, cleaned };
}

export function validateEmailInput(raw: string, required = false): { valid: boolean; cleaned: string; error?: string } {
  const cleaned = raw.trim();
  if (!cleaned) {
    return required
      ? { valid: false, cleaned, error: 'Email address is required.' }
      : { valid: true, cleaned: '' };
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!emailRegex.test(cleaned) || cleaned.length > 100) {
    return { valid: false, cleaned, error: 'Enter a valid email address (e.g. name@example.com).' };
  }
  return { valid: true, cleaned };
}

export function validateImageSource(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (/^https?:\/\/.+/i.test(trimmed)) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) return true;
  return false;
}

export async function compressImageFileToDataUrl(
  file: File,
  maxWidth = 720,
  quality = 0.82
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (PNG, JPG, or WebP).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / Math.max(img.width, 1));
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not process image.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/webp', quality);
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function getOrCreateDeviceId(): string {
  const KEY = 'qr_dine_device_id_v1';
  try {
    let existing = localStorage.getItem(KEY);
    if (existing && existing.length >= 12) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(KEY, generated);
    return generated;
  } catch {
    return `dev_${Date.now().toString(36)}`;
  }
}
