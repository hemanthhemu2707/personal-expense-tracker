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
