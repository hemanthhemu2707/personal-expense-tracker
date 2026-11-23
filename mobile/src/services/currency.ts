export function formatINR(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || isNaN(amount)) {
    return '₹0';
  }
  const isNegative = amount < 0;
  const absAmount = Math.abs(amount);
  const rounded = Math.round(absAmount);
  const numStr = rounded.toString();

  if (numStr.length <= 3) {
    return `${isNegative ? '-' : ''}₹${numStr}`;
  }

  const lastThree = numStr.substring(numStr.length - 3);
  const otherNumbers = numStr.substring(0, numStr.length - 3);
  const formattedOther = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ',');

  return `${isNegative ? '-' : ''}₹${formattedOther},${lastThree}`;
}

export function formatDateIndian(dateStr?: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('T')[0].split('-');
  if (parts.length === 3) {
    return `${parts[2]}-${parts[1]}-${parts[0]}`;
  }
  return dateStr;
}

export function isDateToday(dateStr?: string): boolean {
  if (!dateStr) return false;
  return dateStr.split('T')[0] === new Date().toISOString().split('T')[0];
}

export function isDateYesterday(dateStr?: string): boolean {
  if (!dateStr) return false;
  const yday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
  return dateStr.split('T')[0] === yday;
}
