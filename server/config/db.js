const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

const testConnection = async () => {
  try {
    const { data, error } = await supabase.from('companies').select('count').limit(0);
    if (error && error.code === '42P01') {
      console.log('⚠️  Tables not created yet. Run the migration SQL in Supabase SQL Editor.');
    } else if (error) {
      console.error('Supabase connection error:', error.message);
    } else {
      console.log('✅ Supabase connected successfully');
    }
  } catch (err) {
    console.error('Supabase connection failed:', err.message);
  }
};

module.exports = { supabase, testConnection };
