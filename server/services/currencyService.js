const axios = require('axios');

// Cache to avoid repeated API calls
let countriesCache = null;
let ratesCache = {};

const getCountries = async () => {
  if (countriesCache) return countriesCache;
  try {
    const response = await axios.get('https://restcountries.com/v3.1/all?fields=name,currencies');
    const countries = response.data
      .filter(c => c.currencies && Object.keys(c.currencies).length > 0)
      .map(c => {
        const currencyCode = Object.keys(c.currencies)[0];
        const currencyInfo = c.currencies[currencyCode];
        return {
          name: c.name.common,
          currencyCode,
          currencyName: currencyInfo.name,
          currencySymbol: currencyInfo.symbol || ''
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
    countriesCache = countries;
    return countries;
  } catch (error) {
    console.error('Failed to fetch countries:', error.message);
    return [];
  }
};

const getExchangeRate = async (baseCurrency, targetCurrency) => {
  const cacheKey = `${baseCurrency}_${targetCurrency}`;
  const now = Date.now();

  // Cache rates for 1 hour
  if (ratesCache[cacheKey] && (now - ratesCache[cacheKey].timestamp) < 3600000) {
    return ratesCache[cacheKey].rate;
  }

  try {
    const response = await axios.get(`https://api.exchangerate-api.com/v4/latest/${baseCurrency}`);
    const rate = response.data.rates[targetCurrency];
    if (rate) {
      ratesCache[cacheKey] = { rate, timestamp: now };
      return rate;
    }
    return null;
  } catch (error) {
    console.error('Exchange rate error:', error.message);
    return null;
  }
};

const convertCurrency = async (amount, fromCurrency, toCurrency) => {
  if (fromCurrency === toCurrency) return amount;
  const rate = await getExchangeRate(fromCurrency, toCurrency);
  if (!rate) return null;
  return Math.round(amount * rate * 100) / 100;
};

module.exports = { getCountries, getExchangeRate, convertCurrency };
