import { ExpenseCategory, BankAccount } from '../types';

export interface ParsedBulkExpense {
  id: string;
  amount: number;
  description: string;
  categoryId: number;
  categoryName: string;
  categoryIcon: string;
}

export interface ParsedSmsExpense {
  amount: number;
  description: string;
  date?: string;
  categoryId: number;
  categoryName: string;
  categoryIcon: string;
  bankAccountId?: number;
  bankName?: string;
  refNumber?: string;
}

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  tea: [
    'tea', 'chai', 'coffee', 'juice', 'coconut water', 'tender coconut', 'kabbin halu',
    'sugarcane', 'butter milk', 'buttermilk', 'beeda', 'paan', 'water bottle', 'cool drink',
    'soda', 'lassi', 'shake', 'badam milk', 'horlicks', 'boost', 'green tea', 'lemon tea'
  ],
  food: [
    'food', 'lunch', 'dinner', 'breakfast', 'swiggy', 'zomato', 'hotel', 'mess', 'masala adda',
    'roti', 'biryani', 'rice', 'maggi', 'snack', 'snacks', 'samosa', 'dosa', 'idli', 'chapati',
    'paratha', 'bhel', 'chaat', 'burger', 'pizza', 'shawarma', 'meals', 'thali', 'curry',
    'paneer', 'chicken', 'egg', 'bakery', 'puff', 'cake', 'sweet', 'sweets', 'biscuit'
  ],
  home: [
    'grocery', 'groceries', 'lemon', 'coriander', 'banana', 'apple', 'fruits', 'vegetables',
    'onion', 'tomato', 'potato', 'sabzi', 'dal', 'oil', 'sugar', 'salt', 'milk', 'curd',
    'bread', 'atta', 'soap', 'shampoo', 'paste', 'detergent', 'geyser', 'gyser', 'cylinder',
    'gas', 'water bill', 'electricity', 'maid', 'cook', 'rent', 'pooja', 'agarbatti',
    'flower', 'flowers', 'vessel', 'repair', 'home'
  ],
  petrol: [
    'petrol', 'diesel', 'fuel', 'cng', 'hp petrol', 'indian oil', 'bharat petroleum', 'shell'
  ],
  travel: [
    'auto', 'uber', 'ola', 'rapido', 'metro', 'bus', 'train', 'ticket', 'flight', 'fastag',
    'toll', 'parking', 'puncture', 'stickers bike', 'mechanic', 'service', 'bike repair',
    'car wash', 'bike wash', 'cab', 'taxi'
  ],
  personal: [
    'cutting', 'haircut', 'salon', 'barber', 'shave', 'spa', 'massage', 'cream', 'perfume',
    'deodorant', 'personal', 'hair'
  ],
  shopping: [
    'pants', 'shirt', 'clothes', 'dress', 'tshirt', 'jeans', 'shoes', 'slippers', 'flipkart',
    'amazon', 'myntra', 'zudio', 'trends', 'shopping', 'watch', 'bag', 'towel', 'jacket'
  ],
  entertainment: [
    'spotify', 'netflix', 'prime', 'hotstar', 'youtube', 'movie', 'cinema', 'theatre',
    'popcorn', 'game', 'gaming', 'ott', 'show', 'concert'
  ],
  mobile: [
    'recharge', 'jio', 'airtel', 'vi', 'wifi', 'broadband', 'act fibernet', 'bill payment'
  ],
  health: [
    'medicine', 'tablet', 'doctor', 'hospital', 'pharmacy', 'apollo', 'medical', 'clinic',
    'test', 'scan', 'injection', 'syrup', 'dentist', 'gym', 'protein'
  ]
};

export function predictCategory(text: string, categories: ExpenseCategory[], fallbackCategoryId: number): number {
  if (!text || !categories || categories.length === 0) return fallbackCategoryId;
  const clean = text.toLowerCase().trim();

  for (const [keyGroup, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    const matched = keywords.some(kw => {
      const regex = new RegExp(`\\b${kw}\\b`, 'i');
      return regex.test(clean) || clean.includes(kw);
    });

    if (matched) {
      const cat = categories.find(c => {
        const cName = c.name.toLowerCase();
        if (keyGroup === 'tea' && (cName.includes('tea') || cName.includes('coffee') || cName.includes('food'))) return true;
        if (keyGroup === 'food' && (cName.includes('food') || cName.includes('dining'))) return true;
        if (keyGroup === 'home' && (cName.includes('grocer') || cName.includes('home') || cName.includes('household'))) return true;
        if (keyGroup === 'petrol' && (cName.includes('fuel') || cName.includes('petrol') || cName.includes('transport'))) return true;
        if (keyGroup === 'travel' && (cName.includes('transport') || cName.includes('travel') || cName.includes('transit'))) return true;
        if (keyGroup === 'personal' && (cName.includes('personal') || cName.includes('lifestyle'))) return true;
        if (keyGroup === 'shopping' && (cName.includes('shop') || cName.includes('cloth'))) return true;
        if (keyGroup === 'entertainment' && (cName.includes('entertain') || cName.includes('movie'))) return true;
        if (keyGroup === 'mobile' && (cName.includes('bill') || cName.includes('utility') || cName.includes('mobile'))) return true;
        if (keyGroup === 'health' && (cName.includes('health') || cName.includes('medical'))) return true;
        return false;
      });
      if (cat) return cat.id;
    }
  }

  // Exact name substring fallback
  const directMatch = categories.find(c => clean.includes(c.name.toLowerCase()));
  if (directMatch) return directMatch.id;

  return fallbackCategoryId;
}

export function parseBulkExpenseText(
  rawText: string,
  categories: ExpenseCategory[],
  fallbackCategoryId: number
): ParsedBulkExpense[] {
  if (!rawText.trim()) return [];
  const lines = rawText.split('\n');
  const results: ParsedBulkExpense[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    let amount = 0;
    let description = '';

    const prefixMatch = trimmed.match(/^([₹RsINR\s]*)([0-9]+(?:\.[0-9]{1,2})?)\s*[-:—\s/]\s*(.*)$/i);
    const suffixMatch = trimmed.match(/^(.*?)\s*[-:—\s/]\s*([₹RsINR\s]*)([0-9]+(?:\.[0-9]{1,2})?)$/i);

    if (prefixMatch) {
      amount = parseFloat(prefixMatch[2]);
      description = prefixMatch[3].trim();
    } else if (suffixMatch) {
      description = suffixMatch[1].trim();
      amount = parseFloat(suffixMatch[3]);
    } else {
      const anyNumMatch = trimmed.match(/([0-9]+(?:\.[0-9]{1,2})?)/);
      if (anyNumMatch) {
        amount = parseFloat(anyNumMatch[1]);
        description = trimmed.replace(anyNumMatch[0], '').replace(/[-:—/₹]/g, ' ').trim();
      }
    }

    if (amount > 0) {
      const catId = predictCategory(description, categories, fallbackCategoryId);
      const cat = categories.find(c => c.id === catId) || categories[0];
      results.push({
        id: Math.random().toString(36).substring(2, 9),
        amount,
        description: description || cat.name,
        categoryId: catId,
        categoryName: cat.name,
        categoryIcon: cat.icon || '💸'
      });
    }
  }

  return results;
}

export function parseBankSmsNotification(
  smsText: string,
  categories: ExpenseCategory[],
  bankAccounts: BankAccount[],
  fallbackCategoryId: number
): ParsedSmsExpense | null {
  if (!smsText || !smsText.trim()) return null;
  const raw = smsText.trim();
  const lower = raw.toLowerCase();

  // 1. Extract Amount (handles Rs. 250, INR 1,500, ₹500, etc.)
  let amount = 0;
  const amountPatterns = [
    /(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i,
    /debited\s*(?:by|with)?\s*(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d{1,2})?)/i,
    /spent\s*(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d{1,2})?)/i,
    /paid\s*(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d{1,2})?)/i,
    /sent\s*(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d{1,2})?)/i,
    /vpa\s*.*?(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i
  ];

  for (const pattern of amountPatterns) {
    const match = raw.match(pattern);
    if (match && match[1]) {
      const numStr = match[1].replace(/,/g, '');
      const parsed = parseFloat(numStr);
      if (!isNaN(parsed) && parsed > 0) {
        amount = parsed;
        break;
      }
    }
  }

  if (amount <= 0) return null;

  // 2. Extract Merchant / Payee / Description
  let description = '';
  const payeePatterns = [
    /(?:to|at|vpa|info)\s+([A-Za-z0-9\s&._'-]+?)(?:\s+(?:on|via|using|ref|upi|avl|bal|dated|ending|card|\.|\n|$))/i,
    /(?:spent on|paid to|transferred to)\s+([A-Za-z0-9\s&._'-]+?)(?:\s+(?:on|via|ref|upi|\.|\n|$))/i,
    /(?:swiggy|zomato|amazon|flipkart|uber|ola|rapido|netflix|spotify|myntra|zudio|dmart|blinkit|zepto|dunzo)/i
  ];

  for (const pattern of payeePatterns) {
    const match = raw.match(pattern);
    if (match) {
      const candidate = (match[1] || match[0]).trim();
      if (candidate.length >= 2 && !/^(the|a|an|inr|rs|account|ac|bank)$/i.test(candidate)) {
        description = candidate.substring(0, 45);
        break;
      }
    }
  }

  if (!description) {
    description = 'Card / UPI Transaction';
  }

  // 3. Match Bank Account
  let matchedBankId: number | undefined;
  let matchedBankName: string | undefined;

  for (const acc of bankAccounts) {
    const bName = acc.bankName.toLowerCase();
    if (
      lower.includes(bName) ||
      (bName.includes('hdfc') && lower.includes('hdfc')) ||
      (bName.includes('sbi') && (lower.includes('sbi') || lower.includes('state bank'))) ||
      (bName.includes('icici') && lower.includes('icici')) ||
      (bName.includes('canara') && lower.includes('canara')) ||
      (bName.includes('axis') && lower.includes('axis')) ||
      (bName.includes('kotak') && lower.includes('kotak'))
    ) {
      matchedBankId = acc.id;
      matchedBankName = acc.bankName;
      break;
    }
  }

  // 4. Extract Date if present
  let dateStr = new Date().toISOString().split('T')[0];
  const dateMatch = raw.match(/(\d{1,2})[-/](\d{1,2}|[A-Za-z]{3})[-/](\d{2,4})/);
  if (dateMatch) {
    // If parsed cleanly, keep or fallback to today
  }

  // 5. Predict Category
  const categoryId = predictCategory(description + ' ' + raw, categories, fallbackCategoryId);
  const cat = categories.find(c => c.id === categoryId) || categories[0];

  return {
    amount,
    description,
    date: dateStr,
    categoryId,
    categoryName: cat ? cat.name : 'Other',
    categoryIcon: cat ? cat.icon : '💸',
    bankAccountId: matchedBankId,
    bankName: matchedBankName
  };
}
