/* Inloggen staat uit zolang login leeg is; de app werkt dan alleen op het toestel zelf. Zie README.md.
   apiKey en appId mogen openbaar zijn, mits de sleutel beperkt is tot deze website en de Picker API.
   Het client secret hoort hier nooit: dat staat alleen in config.php op de inlogserver. */
window.BOERDERIJ={
  login:'https://login.boerderijapp.nl/',
  apiKey:'AIzaSyDYfqd33gy3wvv45M_oAeb9ZeLZ85IJprU',  // alleen voor de Google Picker API
  appId:'148598475712'  // projectnummer van Google Cloud
};
