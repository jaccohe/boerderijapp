<?php
// Sla dit bestand op de server op als config.php en vul het client secret en het client ID in.
// Zet config.php nooit op GitHub en stuur het geheim naar niemand.
return [
    'client_secret' => 'PLAK_HIER_HET_CLIENT_SECRET',
    'client_id'     => '',                               // eindigt op .apps.googleusercontent.com
    'app_url'       => 'https://boerderijapp.nl/',
    'server_url'    => 'https://login.boerderijapp.nl/', // precies zo ook bij Google als "Authorized redirect URI"
];
