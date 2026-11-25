const bcrypt = require('bcryptjs')

async function hashPassword() {
    const hash1 = await bcrypt.hash("hunter2", 10);
    const hash2 = await bcrypt.hash("hunter2", 10)

    console.log(hash1);
    console.log(hash2);

    const check1 = await bcrypt.compare("hunter2", hash1);
    const check2 = await bcrypt.compare("wrong", hash2);

    console.log(check1);
    console.log(check2);
}

hashPassword()