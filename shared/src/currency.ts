// ============================================================================
// INDIAN RUPEE FORMATTER & DATE UTILITIES
// Standard Indian Numbering System: Thousands, Lakhs (1,00,000), Crores (1,00,00,000)
// ============================================================================

/**
 * Format any number into Indian Rupee currency format (e.g. ₹5,78,000.00 or ₹40)
 */
export function formatINR(value: number | string | null | undefined, includeDecimals = false): string {
  if (value === null || value === undefined || isNaN(Number(value))) {
    return '₹0';
  }

  const num = Number(value);
  const isNegative = num < 0;
  const absNum = Math.abs(num);

  const parts = absNum.toFixed(2).split('.');
  const integerPart = parts[0];
  const decimalPart = parts[1];

  // Indian numbering regex: last 3 digits, then groups of 2 digits
  let lastThree = integerPart.substring(integerPart.length - 3);
  const otherNumbers = integerPart.substring(0, integerPart.length - 3);
  if (otherNumbers !== '') {
    lastThree = ',' + lastThree;
  }
  const formattedInteger = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + lastThree;

  let result = (isNegative ? '-' : '') + '₹' + formattedInteger;

  if (includeDecimals && decimalPart !== '00') {
    result += '.' + decimalPart;
  } else if (includeDecimals) {
    result += '.00';
  }

  return result;
}

/**
 * Compact Indian formatting: ₹5.57L, ₹98K, ₹1.8Cr
 */
export function formatCompactINR(value: number | null | undefined): string {
  if (value === null || value === undefined || isNaN(Number(value))) {
    return '₹0';
  }
  const num = Number(value);
  const isNegative = num < 0;
  const abs = Math.abs(num);

  let formatted = '';
  if (abs >= 10000000) {
    formatted = (abs / 10000000).toFixed(2) + ' Cr';
  } else if (abs >= 100000) {
    formatted = (abs / 100000).toFixed(2) + ' L';
  } else if (abs >= 1000) {
    formatted = (abs / 1000).toFixed(1) + ' K';
  } else {
    formatted = abs.toFixed(0);
  }

  return (isNegative ? '-' : '') + '₹' + formatted;
}

/**
 * Formats a Date or ISO string to Indian readable date (e.g. "06 Nov 2026")
 */
export function formatDateIndian(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return '';
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (isNaN(date.getTime())) return '';
  
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

/**
 * Get YYYY-MM-DD from Date or current date
 */
export function getISODateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
