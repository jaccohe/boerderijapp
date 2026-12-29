/* Inloggen staat uit zolang login leeg is; de app werkt dan alleen op het toestel zelf. Zie README.md.
   apiKey en appId mogen openbaar zijn, mits de sleutel beperkt is tot deze website en de Picker API.
   Het client secret hoort hier nooit: dat staat alleen in config.php op de inlogserver. */
window.BOERDERIJ={
  login:'',   // 'https://login.boerderijapp.nl/'
  apiKey:'',  // API-sleutel, alleen voor de Google Picker API
  appId:''    // projectnummer van Google Cloud, alleen cijfers
};
