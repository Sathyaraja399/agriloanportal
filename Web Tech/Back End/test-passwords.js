const bcrypt = require('bcrypt');

async function testPasswords() {
  const hashed1 = '$2b$10$EmzNm6i1Aoc.KXdyZnnEl.d2Nwtfvz6rxTxpcHg76GNRjosKYnC5W';
  const hashed2 = '$2b$10$iUEKt/38ZOLw37bSLbppou7eQppAWyGRD/u5U6FvfDDFcciNBwcCG';

  const testPasswords = ['pass', '1234', 'abcd', 'user', 'farmer'];

  console.log('Testing passwords:');
  for (const pass of testPasswords) {
    const isMatch1 = await bcrypt.compare(pass, hashed1);
    const isMatch2 = await bcrypt.compare(pass, hashed2);
    console.log(`Password '${pass}': User1=${isMatch1}, User2=${isMatch2}`);
  }

  console.log('\nGenerating hashes for reference:');
  for (const pass of ['pass', '1234']) {
    const hash = await bcrypt.hash(pass, 10);
    console.log(`Hash for '${pass}': ${hash}`);
  }
}

testPasswords();