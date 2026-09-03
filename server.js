const app = require('./src/app');
const { config } = require('./src/config/env');

app.listen(config.port, () => {
  console.log(`Server running at http://localhost:${config.port}`);
  console.log('Available endpoints:');
  console.log(`  GET http://localhost:${config.port}/health`);
  console.log(`  GET http://localhost:${config.port}/api/metaproperties`);
  console.log(`  GET http://localhost:${config.port}/api/metaPropertiesAndOptions  (CSV download)`);
  console.log(`  GET http://localhost:${config.port}/api/users  (Retrieve users)`);
  console.log(`  GET http://localhost:${config.port}/api/media  (Retrieve assets)`);
});
