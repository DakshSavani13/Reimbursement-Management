const Tesseract = require('tesseract.js');
const path = require('path');

const extractReceiptData = async (imagePath) => {
  try {
    const { data: { text } } = await Tesseract.recognize(imagePath, 'eng', {
      logger: m => {
        if (m.status === 'recognizing text') {
          console.log(`OCR Progress: ${Math.round(m.progress * 100)}%`);
        }
      }
    });

    return parseReceiptText(text);
  } catch (error) {
    console.error('OCR Error:', error.message);
    return null;
  }
};

const parseReceiptText = (text) => {
  const lines = text.split('\n').filter(l => l.trim());
  const result = {
    merchantName: '',
    date: '',
    totalAmount: 0,
    currency: '',
    description: '',
    expenseLines: [],
    rawText: text
  };

  // Extract merchant name (usually first non-empty line)
  if (lines.length > 0) {
    result.merchantName = lines[0].trim();
  }

  // Extract date patterns (MM/DD/YYYY, DD-MM-YYYY, YYYY-MM-DD, etc.)
  const datePatterns = [
    /(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})/,
    /(\d{4}[\/\-\.]\d{1,2}[\/\-\.]\d{1,2})/,
    /((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s*\d{2,4})/i
  ];

  for (const pattern of datePatterns) {
    const match = text.match(pattern);
    if (match) {
      result.date = match[1];
      break;
    }
  }

  // Extract amounts (look for currency symbols and numbers)
  const amountPattern = /[\$€£₹¥]?\s*(\d+[,.]?\d*\.?\d{0,2})/g;
  const amounts = [];
  let match;
  while ((match = amountPattern.exec(text)) !== null) {
    const amount = parseFloat(match[1].replace(',', ''));
    if (amount > 0) amounts.push(amount);
  }

  // Total is usually the largest amount
  if (amounts.length > 0) {
    result.totalAmount = Math.max(...amounts);
  }

  // Detect currency from symbols
  if (text.includes('$')) result.currency = 'USD';
  else if (text.includes('€')) result.currency = 'EUR';
  else if (text.includes('£')) result.currency = 'GBP';
  else if (text.includes('₹')) result.currency = 'INR';
  else if (text.includes('¥')) result.currency = 'JPY';

  // Extract line items (lines with amounts)
  const lineItemPattern = /(.+?)\s+[\$€£₹¥]?\s*(\d+[,.]?\d*\.?\d{0,2})\s*$/;
  for (const line of lines) {
    const lineMatch = line.match(lineItemPattern);
    if (lineMatch) {
      const amount = parseFloat(lineMatch[2].replace(',', ''));
      if (amount > 0 && amount < result.totalAmount) {
        result.expenseLines.push({
          description: lineMatch[1].trim(),
          amount: amount,
          category: 'other'
        });
      }
    }
  }

  // Build description
  result.description = `Receipt from ${result.merchantName}${result.date ? ' on ' + result.date : ''}`;

  return result;
};

module.exports = { extractReceiptData, parseReceiptText };
