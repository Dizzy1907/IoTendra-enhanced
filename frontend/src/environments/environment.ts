export const environment = {
    production: false,
    // The API runs on the same computer as the page, so a phone that opens the page finds it too.
    apiUrl: `http://${typeof location === 'undefined' ? 'localhost' : location.hostname}:5083/api`
};
