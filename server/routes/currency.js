const express = require('express');
const { getCountries, convertCurrency } = require('../services/currencyService');
const { auth } = require('../middleware/auth');

const router = express.Router();

// GET /api/currency/countries — List all countries with currencies
router.get('/countries', async (req, res) => {
  try {
    const countries = await getCountries();
    res.json(countries);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch countries' });
  }
});

// GET /api/currency/convert?from=USD&to=INR&amount=100
router.get('/convert', auth, async (req, res) => {
  try {
    const { from, to, amount } = req.query;
    if (!from || !to || !amount) {
      return res.status(400).json({ message: 'from, to, and amount are required' });
    }

    const converted = await convertCurrency(parseFloat(amount), from, to);
    if (converted === null) {
      return res.status(422).json({ message: 'Conversion not available' });
    }

    res.json({ from, to, originalAmount: parseFloat(amount), convertedAmount: converted });
  } catch (error) {
    res.status(500).json({ message: 'Conversion failed' });
  }
});

module.exports = router;
