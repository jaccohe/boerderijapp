module.exports={testDir:'tests',timeout:45000,use:{baseURL:'http://localhost:4180',viewport:{width:412,height:860},hasTouch:true,isMobile:true,locale:'nl-NL',timezoneId:'Europe/Amsterdam',...(process.env.CHROME?{launchOptions:{executablePath:process.env.CHROME,args:['--no-sandbox']}}:{})},
  webServer:{command:'npx http-server . -p 4180 -c-1 -s',port:4180}};
