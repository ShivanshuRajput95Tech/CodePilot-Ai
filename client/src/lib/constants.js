export const LANGUAGES = ['javascript','typescript','python','java','cpp','c','go','rust','html','css','sql'];

export const EXTENSION_TO_LANGUAGE = {
  js: 'javascript', jsx: 'javascript', ts: 'typescript', tsx: 'typescript',
  py: 'python', java: 'java', cpp: 'cpp', c: 'c', go: 'go', rs: 'rust',
  html: 'html', css: 'css', sql: 'sql'
};

export const SOURCE_FILE_PATTERN = /\.(js|jsx|ts|tsx|py|java|cpp|c|go|rs|html|css|sql)$/i;

export const STARTER_CODE = `function calculateTotal(items) {
  let total = 0;
  for (let i = 0; i < items.length; i++) {
    total = total + items[i].price;
  }
  console.log("Total:", total);
  return total;
}

const users = ["Aarav", "Diya", "Kabir"];
console.log(calculateTotal([{ price: 100 }, { price: 250 }]));`;

export function languageFromFileName(name) {
  const ext = String(name || '').split('.').pop().toLowerCase();
  return EXTENSION_TO_LANGUAGE[ext] || 'javascript';
}
