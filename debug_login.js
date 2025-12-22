const http = require('http');

const data = JSON.stringify({
    username: 'admin',
    password: '123456'
});

const options = {
    hostname: 'localhost',
    port: 5083,
    path: '/api/auth/login',
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'Content-Length': data.length
    }
};

const fs = require('fs');

const req = http.request(options, (res) => {
    console.log(`STATUS: ${res.statusCode}`);
    res.setEncoding('utf8');
    let body = '';
    res.on('data', (chunk) => {
        body += chunk;
    });
    res.on('end', () => {
        fs.writeFileSync('debug_output.txt', body);
        console.log('Body written to debug_output.txt');
    });
});

req.on('error', (e) => {
    console.error(`problem with request: ${e.message}`);
});

req.write(data);
req.end();
