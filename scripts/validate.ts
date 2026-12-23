// node scripts/validate.ts [dir]
import { loadQuestions } from './load.ts';

const { file } = loadQuestions(process.argv[2]);
console.log(`OK: ${file.questions.length} questions`);
