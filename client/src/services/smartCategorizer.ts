import { ExpenseCategory } from '@expense-tracker/shared';

// Keyword to category match patterns
const CATEGORY_KEYWORDS: Record<string, string[]> = {
  // Tea, Coffee, Juices, Beverages, Coconut water
  tea: [
    'tea', 'chai', 'coffee', 'juice', 'coconut water', 'tender coconut', 'kabbin halu',
    'sugarcane', 'butter milk', 'buttermilk', 'beeda', 'paan', 'water bottle', 'cool drink',
    'soda', 'lassi', 'shake', 'badam milk', 'horlicks', 'boost', 'green tea', 'lemon tea'
  ],

  // Cooked meals, dining, restaurants, food delivery
  food: [
    'food', 'lunch', 'dinner', 'breakfast', 'swiggy', 'zomato', 'hotel', 'mess', 'masala adda',
    'roti', 'biryani', 'rice', 'maggi', 'snack', 'snacks', 'samosa', 'dosa', 'idli', 'chapati',
    'paratha', 'bhel', 'chaat', 'burger', 'pizza', 'shawarma', 'meals', 'thali', 'curry',
    'paneer', 'chicken', 'egg', 'bakery', 'puff', 'cake', 'sweet', 'sweets', 'biscuit'
  ],

  // Groceries, veggies, household staples
  home: [
    'grocery', 'groceries', 'lemon', 'coriander', 'banana', 'apple', 'fruits', 'vegetables',
    'onion', 'tomato', 'potato', 'sabzi', 'dal', 'oil', 'sugar', 'salt', 'milk', 'curd',
    'bread', 'atta', 'soap', 'shampoo', 'paste', 'detergent', 'geyser', 'gyser', 'cylinder',
    'gas', 'water bill', 'electricity', 'maid', 'cook', 'rent', 'pooja', 'agarbatti',
    'flower', 'flowers', 'vessel', 'repair', 'home'
  ],

  // Vehicle fuel
  petrol: [
    'petrol', 'diesel', 'fuel', 'cng', 'hp petrol', 'indian oil', 'bharat petroleum', 'shell'
  ],

  // Travel, transit, commute
  travel: [
    'auto', 'uber', 'ola', 'rapido', 'metro', 'bus', 'train', 'ticket', 'flight', 'fastag',
    'toll', 'parking', 'puncture', 'stickers bike', 'mechanic', 'service', 'bike repair',
    'car wash', 'bike wash', 'cab', 'taxi'
  ],

  // Personal grooming, haircuts
  personal: [
    'cutting', 'haircut', 'salon', 'barber', 'shave', 'spa', 'massage', 'cream', 'perfume',
    'deodorant', 'personal', 'hair'
  ],

  // Clothes, shopping, footwear
  shopping: [
    'pants', 'shirt', 'clothes', 'dress', 'tshirt', 'jeans', 'shoes', 'slippers', 'flipkart',
    'amazon', 'myntra', 'zudio', 'trends', 'shopping', 'watch', 'bag', 'towel', 'jacket'
  ],

  // Subscriptions, streaming, movies
  entertainment: [
    'spotify', 'netflix', 'prime', 'hotstar', 'youtube', 'movie', 'cinema', 'theatre',
    'popcorn', 'game', 'gaming', 'ott', 'show', 'concert'
  ],

  // Mobile recharges, broadband
  mobile: [
    'recharge', 'jio', 'airtel', 'vi', 'wifi', 'wi-fi', 'broadband', 'hotspot', 'fiber', 'phone bill'
  ],

  // Healthcare, medicine
  medical: [
    'medicine', 'doctor', 'tablet', 'pharmacy', 'hospital', 'clinic', 'syrup', 'bandage',
    'test', 'lab', 'medical', 'ointment', 'apollo', 'medplus', 'health'
  ]
};

/**
 * Predicts the most suitable category for a given expense description
 */
export function predictCategory(
  description: string,
  categories: ExpenseCategory[]
): { category: ExpenseCategory; confidence: number } | null {
  if (!description || !description.trim()) return null;
  const desc = description.toLowerCase().trim();

  // Find category candidates
  let bestMatchCategory: ExpenseCategory | null = null;
  let highestScore = 0;

  for (const [key, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    // Check if any keyword appears in the description
    for (const kw of keywords) {
      // Word boundary or substring match
      const isMatch = desc.includes(kw);
      if (isMatch) {
        // Calculate score based on keyword length and exactness
        const score = kw.length === desc.length ? 100 : kw.length;
        if (score > highestScore) {
          // Find matching category in user's category list
          const found = categories.find(c => {
            const cName = c.name.toLowerCase();
            if (key === 'tea' && (cName.includes('tea') || cName.includes('coffee') || cName.includes('juice') || cName.includes('drink'))) return true;
            if (key === 'food' && cName.includes('food')) return true;
            if (key === 'home' && (cName.includes('home') || cName.includes('grocer'))) return true;
            if (key === 'petrol' && cName.includes('petrol')) return true;
            if (key === 'travel' && (cName.includes('travel') || cName.includes('transport'))) return true;
            if (key === 'personal' && (cName.includes('personal') || cName.includes('lifestyle'))) return true;
            if (key === 'shopping' && cName.includes('shop')) return true;
            if (key === 'entertainment' && (cName.includes('entertain') || cName.includes('subscription'))) return true;
            if (key === 'mobile' && (cName.includes('mobile') || cName.includes('internet'))) return true;
            if (key === 'medical' && (cName.includes('medic') || cName.includes('health'))) return true;
            return false;
          });

          if (found) {
            highestScore = score;
            bestMatchCategory = found;
          }
        }
      }
    }
  }

  // Also check direct match against category names
  if (!bestMatchCategory) {
    for (const c of categories) {
      if (desc.includes(c.name.toLowerCase())) {
        return { category: c, confidence: 90 };
      }
    }
  }

  if (bestMatchCategory) {
    return { category: bestMatchCategory, confidence: Math.min(95, 50 + highestScore) };
  }

  return null;
}

/**
 * Parses free-form text input containing multiple expense lines
 * Handles formats like:
 *   "17 - curd"
 *   "Spotify - 119"
 *   "tea 15"
 *   "140 rice"
 *   "Banana - 10"
 *   "70 - coconut water"
 */
export interface ParsedBulkExpense {
  id: string;
  amount: number;
  description: string;
  categoryId: number;
  categoryName: string;
  categoryIcon: string;
  rawText: string;
}

export interface ParsedSmsExpense {
  amount: number;
  description: string;
  bankAccountId?: number;
  bankName?: string;
  categoryId: number;
  categoryName: string;
  categoryIcon: string;
  date: string;
  confidence: number;
  rawSms: string;
}

/**
 * Intelligent Indian Bank SMS & UPI Push Notification Parser
 * Supports HDFC, Canara, SBI, ICICI, Axis, Kotak, PhonePe, GPay, Paytm, etc.
 */
export function parseBankSmsNotification(
  smsText: string,
  categories: ExpenseCategory[],
  bankAccounts: any[] = [],
  defaultCategoryId: number = 1
): ParsedSmsExpense | null {
  if (!smsText || !smsText.trim()) return null;
  const raw = smsText.trim();

  // 1. Extract Amount
  let amount = 0;
  // Match "Rs. 250", "INR 250.00", "₹710", "debited by 140", "paid Rs 15"
  const amountRegex = /(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i;
  const debitedRegex = /(?:debited\s+(?:by\s+)?|paid\s+|spent\s+)(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d{1,2})?)/i;
  
  const m1 = raw.match(amountRegex);
  const m2 = raw.match(debitedRegex);

  if (m1 && m1[1]) {
    amount = parseFloat(m1[1].replace(/,/g, ''));
  } else if (m2 && m2[1]) {
    amount = parseFloat(m2[1].replace(/,/g, ''));
  } else {
    // Fallback: look for standard currency numbers
    const fallbackNum = raw.match(/\b\d+(?:\.\d{1,2})?\b/);
    if (fallbackNum) amount = parseFloat(fallbackNum[0]);
  }

  if (!amount || isNaN(amount) || amount <= 0) return null;

  // 2. Extract Merchant / Recipient / Description
  let description = '';
  const toMerchantRegex = /(?:to|at|towards|for|vpa)\s+([A-Za-z0-9\s&'-]{2,30}?)(?:\s+(?:via|on|using|ref|bal|avail|avl|acct|a\/c|upi|netbanking|\.|\n|,|$))/i;
  const mMerchant = raw.match(toMerchantRegex);

  if (mMerchant && mMerchant[1]) {
    description = mMerchant[1].replace(/(?:upi|ref|txn|a\/c|card|ending|\d+)/gi, '').trim();
  }

  // If description still empty, clean up common words
  if (!description || description.length < 2) {
    // Check known brands in the text
    const brands = ['swiggy', 'zomato', 'spotify', 'amazon', 'flipkart', 'uber', 'ola', 'rapido', 'netflix', 'jio', 'airtel', 'petrol', 'rice', 'tea', 'curd', 'juice', 'coconut water'];
    for (const b of brands) {
      if (raw.toLowerCase().includes(b)) {
        description = b.toUpperCase();
        break;
      }
    }
  }

  if (!description) {
    description = 'UPI Transaction';
  } else {
    description = description.charAt(0).toUpperCase() + description.slice(1);
  }

  // 3. Match Bank Account
  let matchedBankId: number | undefined;
  let matchedBankName: string | undefined;

  for (const acc of bankAccounts) {
    const bName = (acc.bankName || '').toLowerCase();
    const rawLower = raw.toLowerCase();
    if (rawLower.includes(bName)) {
      matchedBankId = acc.id;
      matchedBankName = acc.bankName;
      break;
    }
    // Also check account number last 4 digits
    if (acc.accountNumberMasked) {
      const lastDigits = acc.accountNumberMasked.replace(/\D/g, '');
      if (lastDigits && raw.includes(lastDigits)) {
        matchedBankId = acc.id;
        matchedBankName = acc.bankName;
        break;
      }
    }
  }

  // Fallback to default bank or primary salary bank if not found
  if (!matchedBankId && bankAccounts.length > 0) {
    const primary = bankAccounts.find(b => b.isPrimarySalary) || bankAccounts[0];
    matchedBankId = primary.id;
    matchedBankName = primary.bankName;
  }

  // 4. Auto-Detect Category
  const defaultCat = categories.find(c => c.id === defaultCategoryId) || categories[0];
  const prediction = predictCategory(description, categories);
  const chosenCat = prediction ? prediction.category : defaultCat;

  // 5. Date Extraction (fallback to today)
  let date = new Date().toISOString().split('T')[0];
  const dateMatch = raw.match(/(\d{1,2})[-/.](\d{1,2}|[a-zA-Z]{3})[-/.](\d{2,4})/);
  if (dateMatch) {
    try {
      const parsed = new Date(dateMatch[0]);
      if (!isNaN(parsed.getTime()) && parsed <= new Date()) {
        date = parsed.toISOString().split('T')[0];
      }
    } catch (e) {}
  }

  return {
    amount,
    description,
    bankAccountId: matchedBankId,
    bankName: matchedBankName,
    categoryId: chosenCat.id,
    categoryName: chosenCat.name,
    categoryIcon: chosenCat.icon,
    date,
    confidence: prediction ? prediction.confidence : 50,
    rawSms: raw
  };
}

export function parseBulkExpenseText(
  text: string,
  categories: ExpenseCategory[],
  defaultCategoryId: number = 1
): ParsedBulkExpense[] {
  if (!text || !text.trim()) return [];

  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const results: ParsedBulkExpense[] = [];
  const defaultCat = categories.find(c => c.id === defaultCategoryId) || categories[0];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // Ignore markdown dividers or day titles like "---", "Saturday - 1294", "Sunday"
    if (/^[-=_*]{3,}$/.test(line)) continue;
    if (/^(saturday|sunday|monday|tuesday|wednesday|thursday|friday|weekend|total)/i.test(line)) continue;

    let amount = 0;
    let description = '';

    // Pattern 1: Amount first, then delimiter, then note: "17 - curd", "70 - coconut water", "15 tea", "₹140 rice"
    const amountFirst = line.match(/^₹?\s*(\d+(?:\.\d+)?)\s*[-:]?\s*(.+)$/);

    // Pattern 2: Note first, then delimiter, then amount: "Spotify - 119", "Maggi - 40", "Tea: 15", "Coconut water -60", "Juice 25"
    const noteFirst = line.match(/^(.+?)\s*[-:]\s*₹?\s*(\d+(?:\.\d+)?)$/) || line.match(/^([a-zA-Z\s&/]+)\s+₹?\s*(\d+(?:\.\d+)?)$/);

    if (amountFirst && amountFirst[1] && amountFirst[2]) {
      amount = parseFloat(amountFirst[1]);
      description = amountFirst[2].replace(/^[-:\s]+/, '').trim();
    } else if (noteFirst && noteFirst[1] && noteFirst[2]) {
      description = noteFirst[1].trim();
      amount = parseFloat(noteFirst[2]);
    } else {
      // Fallback: look for any number in the string
      const numMatch = line.match(/\b(\d+(?:\.\d+)?)\b/);
      if (numMatch) {
        amount = parseFloat(numMatch[1]);
        description = line.replace(numMatch[0], '').replace(/[-:₹]+/g, ' ').trim();
      }
    }

    if (amount > 0 && description) {
      // Auto-categorize
      const prediction = predictCategory(description, categories);
      const chosenCategory = prediction ? prediction.category : defaultCat;

      results.push({
        id: `bulk_${Date.now()}_${i}`,
        amount,
        description: description.charAt(0).toUpperCase() + description.slice(1),
        categoryId: chosenCategory.id,
        categoryName: chosenCategory.name,
        categoryIcon: chosenCategory.icon,
        rawText: line
      });
    }
  }

  return results;
}
