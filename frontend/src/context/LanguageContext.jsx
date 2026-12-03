import { cloneElement, createContext, isValidElement, useContext, useEffect, useMemo, useState } from 'react';

const translations = {
  en: {
    dashboard: 'Dashboard', soilMoisture: 'Soil Moisture', irrigation: 'Irrigation Management', animalDetection: 'Animal Detection', weather: 'Weather', notifications: 'Notifications', analytics: 'Analytics & Reports', farms: 'Farm Management', devices: 'Devices & Sensors', settings: 'Settings', language: 'Language', selectLanguage: 'Select language', profileSettings: 'Profile & Settings', signOut: 'Sign Out', hardwareMode: 'Hardware Mode', demoMode: 'Demo Mode', signIn: 'Sign in to Farm Automate System', signInSubtitle: 'Smart Irrigation & Animal Intrusion Detection System', email: 'Email address', password: 'Password', signingIn: 'Signing in...', demoAccount: 'Demo Farmer Account', useDemo: 'Use Demo Credentials', newFarmer: 'New farmer?', createAccount: 'Create an account', createFarmer: 'Create Farmer Account', registerSubtitle: 'Register to monitor fields, irrigation pumps, and perimeter alerts', fullName: 'Full Name', passwordHint: 'Password (min 6 characters)', city: 'City / Town', countryCode: 'Country Code', phone: 'Phone Number (optional)', creatingAccount: 'Creating account...', alreadyRegistered: 'Already registered?', refresh: 'Refresh', currentMoisture: 'Current Soil Moisture', loading: 'Loading farm telemetry...', farmAccount: 'Farm Account', demoActive: 'Demo Mode Active (Simulated IoT Telemetry)', hardwareActive: 'Hardware Integration Mode', sampleMoisture: 'Sample Moisture Reading', simulateIntrusion: 'Simulate Intrusion', loadSampleFarm: 'Load Sample Farm & Sensors', weatherRain: 'Weather & Rain Chance', soilTrend: 'Soil Moisture Trend (Last 24 Hours)', advisory: 'Field & Weather Advisory', recentIrrigation: 'Recent Irrigation Cycles'
  },
  hi: {
    dashboard: 'डैशबोर्ड', soilMoisture: 'मिट्टी की नमी', irrigation: 'सिंचाई प्रबंधन', animalDetection: 'पशु पहचान', weather: 'मौसम', notifications: 'सूचनाएँ', analytics: 'विश्लेषण और रिपोर्ट', farms: 'खेत प्रबंधन', devices: 'डिवाइस और सेंसर', settings: 'सेटिंग्स', language: 'भाषा', selectLanguage: 'भाषा चुनें', profileSettings: 'प्रोफ़ाइल और सेटिंग्स', signOut: 'साइन आउट', hardwareMode: 'हार्डवेयर मोड', demoMode: 'डेमो मोड', signIn: 'Farm Automate System में साइन इन करें', signInSubtitle: 'स्मार्ट सिंचाई और पशु घुसपैठ पहचान प्रणाली', email: 'ईमेल पता', password: 'पासवर्ड', signingIn: 'साइन इन हो रहा है...', demoAccount: 'डेमो किसान खाता', useDemo: 'डेमो क्रेडेंशियल उपयोग करें', newFarmer: 'नए किसान?', createAccount: 'खाता बनाएँ', createFarmer: 'किसान खाता बनाएँ', registerSubtitle: 'खेत, सिंचाई पंप और सीमा अलर्ट देखने के लिए पंजीकरण करें', fullName: 'पूरा नाम', passwordHint: 'पासवर्ड (कम से कम 6 अक्षर)', city: 'शहर / कस्बा', countryCode: 'देश कोड', phone: 'फ़ोन नंबर (वैकल्पिक)', creatingAccount: 'खाता बनाया जा रहा है...', alreadyRegistered: 'पहले से पंजीकृत?', refresh: 'रीफ़्रेश', currentMoisture: 'वर्तमान मिट्टी की नमी', loading: 'खेत का डेटा लोड हो रहा है...', farmAccount: 'खेत खाता', demoActive: 'डेमो मोड सक्रिय (सिम्युलेटेड IoT डेटा)', hardwareActive: 'हार्डवेयर एकीकरण मोड', sampleMoisture: 'नमी का नमूना लें', simulateIntrusion: 'घुसपैठ का अनुकरण करें', loadSampleFarm: 'नमूना खेत और सेंसर जोड़ें', weatherRain: 'मौसम और बारिश की संभावना', soilTrend: 'मिट्टी की नमी की प्रवृत्ति (पिछले 24 घंटे)', advisory: 'खेत और मौसम सलाह', recentIrrigation: 'हाल की सिंचाई चक्र'
  },
  mr: {
    'Demo Simulation Active': 'डेमो सिम्युलेशन सुरू आहे', 'Hardware Mode': 'हार्डवेअर मोड',
    'Simulated IoT readings separated from ESP8266 hardware data.': 'अनुकरण केलेली IoT मोजमापे ESP8266 हार्डवेअर डेटापासून वेगळी ठेवली आहेत.',
    'Waiting for authenticated ESP8266/Arduino telemetry.': 'अधिकृत ESP8266/Arduino टेलिमेट्रीची प्रतीक्षा आहे.',
    'Farmer': 'शेतकरी', 'Farm Account': 'शेत खाते', 'Demo Mode': 'डेमो मोड',
    'Loading irrigation controls...': 'सिंचन नियंत्रणे लोड होत आहेत...',
    'Loading perimeter security logs...': 'परिघीय सुरक्षा नोंदी लोड होत आहेत...',
    'Fetching farm weather forecast...': 'शेताचा हवामान अंदाज मिळवत आहे...',
    'Demo Mode Active (Simulated IoT Telemetry)': 'डेमो मोड सुरू (अनुकरण केलेली IoT टेलिमेट्री)',
    'Hardware Integration Mode': 'हार्डवेअर एकीकरण मोड', 'DEMO DATA': 'डेमो डेटा', 'HARDWARE': 'हार्डवेअर',
    'Arduino/ESP8266 hardware is not required right now. Realistic soil moisture, pump cycles, and PIR/IR events are simulated and tagged separately from future hardware records.': 'सध्या Arduino/ESP8266 हार्डवेअरची आवश्यकता नाही. मातीचा ओलावा, पंप चक्रे आणि PIR/IR घटना अनुकरण करून भविष्यातील हार्डवेअर नोंदींपासून वेगळ्या चिन्हांकित केल्या जातात.',
    'Listening for authenticated ESP8266/Arduino sensor payloads via /api/device/* endpoints.': '/api/device/* मार्गांद्वारे अधिकृत ESP8266/Arduino सेन्सर डेटाची प्रतीक्षा आहे.',
    'Auto Mode': 'स्वयंचलित पद्धत', 'Manual Mode': 'हस्तचालित पद्धत', 'Mixed Modes': 'मिश्र पद्धती',
    'No cycles yet': 'अद्याप चक्रे नाहीत', 'Secure': 'सुरक्षित', 'Farm Location': 'शेताचे स्थान',
    'Weather telemetry ready. Threshold monitoring active.': 'हवामान टेलिमेट्री तयार आहे. मर्यादांचे निरीक्षण सुरू आहे.',
    'Running...': 'चालू आहे...', 'Never': 'कधीच नाही', 'Active': 'सक्रिय', 'Cleared': 'निकाली',
    'Turn ': 'बदला ', 'Today': 'आज', 'Last 7 Days': 'मागील ७ दिवस', 'Last 30 Days': 'मागील ३० दिवस',
    'Today Irrigation Summary': 'आजचा सिंचन सारांश', 'Last 7 Days Irrigation Summary': 'मागील ७ दिवसांचा सिंचन सारांश',
    'Last 30 Days Irrigation Summary': 'मागील ३० दिवसांचा सिंचन सारांश',
    'Soil Moisture Historical Report': 'मातीच्या ओलाव्याचा ऐतिहासिक अहवाल',
    'Minimum Moisture': 'किमान ओलावा', 'Maximum Moisture': 'कमाल ओलावा', 'Average Moisture': 'सरासरी ओलावा',
    'Total Matching Records': 'जुळणाऱ्या नोंदींची एकूण संख्या', 'None': 'काहीही नाही',
    'Water today:': 'आजचे पाणी:', 'Current Soil Moisture': 'सध्याचा मातीतील ओलावा',
    'Total Fields': 'एकूण क्षेत्रे', 'Online Devices': 'ऑनलाइन उपकरणे',
    'Sign Out': 'साइन आउट', 'Profile & Settings': 'प्रोफाइल आणि सेटिंग्ज',
    dashboard: 'डॅशबोर्ड', soilMoisture: 'मातीची ओलावा', irrigation: 'सिंचन व्यवस्थापन', animalDetection: 'प्राणी शोध', weather: 'हवामान', notifications: 'सूचना', analytics: 'विश्लेषण आणि अहवाल', farms: 'शेत व्यवस्थापन', devices: 'साधने आणि सेंसर', settings: 'सेटिंग्ज', language: 'भाषा', selectLanguage: 'भाषा निवडा', profileSettings: 'प्रोफाइल आणि सेटिंग्ज', signOut: 'साइन आउट', hardwareMode: 'हार्डवेअर मोड', demoMode: 'डेमो मोड', signIn: 'Farm Automate System मध्ये साइन इन करा', signInSubtitle: 'स्मार्ट सिंचन आणि प्राणी घुसखोरी शोध प्रणाली', email: 'ईमेल पत्ता', password: 'पासवर्ड', signingIn: 'साइन इन होत आहे...', demoAccount: 'डेमो शेतकरी खाते', useDemo: 'डेमो क्रेडेन्शियल वापरा', newFarmer: 'नवीन शेतकरी?', createAccount: 'खाते तयार करा', createFarmer: 'शेतकरी खाते तयार करा', registerSubtitle: 'शेत, सिंचन पंप आणि सीमा सूचना पाहण्यासाठी नोंदणी करा', fullName: 'पूर्ण नाव', passwordHint: 'पासवर्ड (किमान 6 अक्षरे)', city: 'शहर / गाव', countryCode: 'देश कोड', phone: 'फोन नंबर (ऐच्छिक)', creatingAccount: 'खाते तयार होत आहे...', alreadyRegistered: 'आधीच नोंदणीकृत?', refresh: 'रिफ्रेश', currentMoisture: 'सध्याचा मातीचा ओलावा', loading: 'शेताचा डेटा लोड होत आहे...', farmAccount: 'शेत खाते', demoActive: 'डेमो मोड सक्रिय (सिम्युलेटेड IoT डेटा)', hardwareActive: 'हार्डवेअर एकीकरण मोड', sampleMoisture: 'ओलावाचा नमुना', simulateIntrusion: 'घुसखोरीचे अनुकरण', loadSampleFarm: 'नमुना शेत आणि सेंसर जोडा', weatherRain: 'हवामान आणि पावसाची शक्यता', soilTrend: 'मातीच्या ओलावाचा कल (मागील 24 तास)', advisory: 'शेत आणि हवामान सल्ला', recentIrrigation: 'अलीकडील सिंचन चक्र'
  },
  gu: {
    dashboard: 'ડેશબોર્ડ', soilMoisture: 'માટીની ભેજ', irrigation: 'સિંચાઈ વ્યવસ્થાપન', animalDetection: 'પ્રાણી ઓળખ', weather: 'હવામાન', notifications: 'સૂચનાઓ', analytics: 'વિશ્લેષણ અને અહેવાલ', farms: 'ખેડૂત વ્યવસ્થાપન', devices: 'ઉપકરણો અને સેન્સર', settings: 'સેટિંગ્સ', language: 'ભાષા', selectLanguage: 'ભાષા પસંદ કરો', profileSettings: 'પ્રોફાઇલ અને સેટિંગ્સ', signOut: 'સાઇન આઉટ', hardwareMode: 'હાર્ડવેર મોડ', demoMode: 'ડેમો મોડ', signIn: 'Farm Automate System માં સાઇન ઇન કરો', signInSubtitle: 'સ્માર્ટ સિંચાઈ અને પ્રાણી ઘૂસણખોરી ઓળખ સિસ્ટમ', email: 'ઈમેઇલ સરનામું', password: 'પાસવર્ડ', signingIn: 'સાઇન ઇન થઈ રહ્યું છે...', demoAccount: 'ડેમો ખેડૂત ખાતું', useDemo: 'ડેમો ઓળખપત્રો વાપરો', newFarmer: 'નવા ખેડૂત?', createAccount: 'ખાતું બનાવો', createFarmer: 'ખેડૂત ખાતું બનાવો', registerSubtitle: 'ખેતરો, સિંચાઈ પંપ અને सीमा અલર્ટ જોવા માટે નોંધણી કરો', fullName: 'પૂરું નામ', passwordHint: 'પાસવર્ડ (ઓછામાં ઓછા 6 અક્ષર)', city: 'શહેર / ગામ', countryCode: 'દેશ કોડ', phone: 'ફોન નંબર (વૈકલ્પિક)', creatingAccount: 'ખાતું બની રહ્યું છે...', alreadyRegistered: 'પહેલેથી નોંધાયેલ?', refresh: 'રિફ્રેશ', currentMoisture: 'વર્તમાન માટી ભેજ', loading: 'ખેતરનો ડેટા લોડ થઈ રહ્યો છે...', farmAccount: 'ખેતર ખાતું', demoActive: 'ડેમો મોડ સક્રિય (સિમ્યુલેટેડ IoT ડેટા)', hardwareActive: 'હાર્ડવેર એકીકરણ મોડ', sampleMoisture: 'ભેજ નમૂना લો', simulateIntrusion: 'ઘૂસણખોરીનું अनुकरण', loadSampleFarm: 'નમૂना ખેતર અને સેન્સર ઉમેરો', weatherRain: 'હવામાન અને વરસાદની શક્યતા', soilTrend: 'માટી ભેજ પ્રવૃત્તિ (છેલ્લા 24 કલાક)', advisory: 'ખેતર અને હવામાન સલાહ', recentIrrigation: 'તાજેતરના સિંચાઈ ચક્ર'
  }
};

const pagePhrases = {
  mr: {
    'Loading Farm Automate System workspace...': 'Farm Automate System कार्यक्षेत्र लोड होत आहे...',
    'Average Moisture': 'सरासरी ओलावा', 'Minimum Recorded': 'नोंदवलेली किमान पातळी',
    'Lowest in selected filter': 'निवडलेल्या फिल्टरमधील सर्वात कमी', 'Maximum Recorded': 'नोंदवलेली कमाल पातळी',
    'Highest in selected filter': 'निवडलेल्या फिल्टरमधील सर्वात जास्त', 'Field': 'शेत', 'All Fields': 'सर्व शेत',
    'Status': 'स्थिती', 'All Statuses': 'सर्व स्थिती', 'Dry': 'कोरडे', 'Normal': 'सामान्य', 'Wet': 'ओले',
    'Data Source': 'डेटाचा स्रोत', 'All Sources': 'सर्व स्रोत', 'Demo (Simulated)': 'डेमो (अनुकरण केलेले)',
    'Hardware (ESP8266)': 'हार्डवेअर (ESP8266)', 'Start Date': 'प्रारंभ तारीख', 'End Date': 'समाप्ती तारीख',
    'Timestamp': 'वेळेचा शिक्का', 'Farm / Field': 'शेत / क्षेत्र', 'Sensor ID': 'सेन्सर आयडी',
    'Moisture %': 'ओलावा %', 'Source': 'स्रोत', 'Safety & Hardware Architecture:': 'सुरक्षा आणि हार्डवेअर रचना:',
    'Mode': 'पद्धत', 'Automatic': 'स्वयंचलित', 'Manual': 'हस्तचालित', 'Min % (ON)': 'किमान % (चालू)',
    'Max % (OFF)': 'कमाल % (बंद)', 'Flow (L/min)': 'प्रवाह (लिटर/मिनिट)', 'Start Timestamp': 'प्रारंभ वेळ',
    'Stop Timestamp': 'थांबण्याची वेळ', 'Duration': 'कालावधी', 'Activation': 'सक्रियता',
    'Est. Water': 'अंदाजे पाणी', 'Confirm Manual Pump Activation': 'पंप हस्तचालितपणे सुरू करण्याची पुष्टी करा',
    'Perimeter Sensor Scope:': 'परिघीय सेन्सरची व्याप्ती:', 'Total Detections': 'एकूण ओळख',
    'Intrusion frequency': 'घुसखोरीची वारंवारता', 'No alarm activations.': 'अलार्म सक्रिय झालेला नाही.',
    'Farm Zone': 'शेताचा विभाग', 'All Zones': 'सर्व विभाग', 'Sensor Type': 'सेन्सरचा प्रकार',
    'All Sensors': 'सर्व सेन्सर', 'Event ID': 'घटना आयडी', 'Date & Time': 'तारीख आणि वेळ',
    'Sensor': 'सेन्सर', 'Alarm': 'अलार्म', 'Notification': 'सूचना', 'Action': 'कृती',
    'Surface wind': 'जमिनीजवळील वारा', 'Next 24h outlook': 'पुढील २४ तासांचा अंदाज',
    'City / District': 'शहर / जिल्हा', 'Country Code (ISO)': 'देश कोड (ISO)',
    'Alert Type': 'सूचनेचा प्रकार', 'All Types': 'सर्व प्रकार', 'Low Moisture': 'कमी ओलावा',
    'Pump Started': 'पंप सुरू झाला', 'Pump Stopped': 'पंप थांबला', 'Animal Intrusion': 'प्राण्याची घुसखोरी',
    'Alarm Activated': 'अलार्म सक्रिय झाला', 'Sensor Disconnected': 'सेन्सरचा संपर्क तुटला',
    'Weather Warning': 'हवामान सूचना', 'Severity': 'तीव्रता', 'All Severities': 'सर्व तीव्रता',
    'Critical': 'अत्यंत गंभीर', 'Warning': 'इशारा', 'Info': 'माहिती', 'Read Status': 'वाचन स्थिती',
    'All': 'सर्व', 'Unread Only': 'फक्त न वाचलेल्या', 'Read Only': 'फक्त वाचलेल्या',
    'Min Moisture': 'किमान ओलावा', 'Max Moisture': 'कमाल ओलावा', 'Avg Moisture': 'सरासरी ओलावा',
    'Water Consumed': 'वापरलेले पाणी', 'Pump Hours / Cycles': 'पंपाचे तास / चक्रे',
    'Animal Intrusions': 'प्राण्यांची घुसखोरी', 'Water today:': 'आजचे पाणी:',
    'No recent alerts.': 'अलीकडील सूचना नाहीत.', 'Reason': 'कारण', 'Water (L)': 'पाणी (लिटर)',
    'Field / Zone': 'शेत / विभाग', 'Farm': 'शेत', 'Crop & Soil': 'पीक आणि माती', 'Planted': 'लागवड',
    'Thresholds': 'मर्यादा', 'Actions': 'कृती', 'Edit field': 'शेत संपादित करा',
    'Delete field': 'शेत हटवा', 'Farm Name': 'शेताचे नाव', 'Location': 'स्थान',
    'Land Area': 'जमिनीचे क्षेत्रफळ', 'Unit': 'एकक', 'Acres': 'एकर', 'Hectares': 'हेक्टर',
    'Description': 'वर्णन', 'Parent Farm': 'मुख्य शेत', 'Field Name': 'क्षेत्राचे नाव',
    'Security Zone Label': 'सुरक्षा विभागाचे नाव', 'Crop Name': 'पिकाचे नाव', 'Soil Type': 'मातीचा प्रकार',
    'Loamy': 'पोयट्याची', 'Clay': 'चिकणमाती', 'Sandy': 'वालुकामय', 'Silty': 'गाळाची',
    'Black Cotton': 'काळी कापसाची माती', 'Red Laterite': 'लाल जांभी माती', 'Other': 'इतर',
    'Planting Date': 'लागवडीची तारीख', 'Irrigation Mode': 'सिंचन पद्धत',
    'Min Moisture % (Start)': 'किमान ओलावा % (सुरू)', 'Max Moisture % (Stop)': 'कमाल ओलावा % (थांबा)',
    'Device ID': 'डिव्हाइस आयडी', 'Name & Type': 'नाव आणि प्रकार', 'Last Heartbeat': 'शेवटचा संपर्क',
    'Toggle simulated online/offline status': 'अनुकरण केलेली ऑनलाइन/ऑफलाइन स्थिती बदला',
    'Generate hardware API key': 'हार्डवेअर API की तयार करा', 'Delete device': 'डिव्हाइस हटवा',
    'Telemetry Ingestion': 'टेलिमेट्री प्राप्ती', 'Authorized Commands': 'अधिकृत आदेश',
    'Register New Sensor / Controller': 'नवीन सेन्सर / कंट्रोलर नोंदवा', 'Device Type': 'डिव्हाइसचा प्रकार',
    'Device Name': 'डिव्हाइसचे नाव', 'Telemetry Source': 'टेलिमेट्री स्रोत',
    'Hardware (ESP8266 / Arduino)': 'हार्डवेअर (ESP8266 / Arduino)',
    'Full Name': 'पूर्ण नाव', 'Phone Number (for future SMS alerts)': 'फोन नंबर (भविष्यातील SMS सूचनांसाठी)',
    'City / Weather Location': 'शहर / हवामानाचे स्थान', 'State': 'राज्य', 'Country Code': 'देश कोड',
    'Enable Demo Mode Simulation': 'डेमो मोडचे अनुकरण सुरू करा',
    'Default Min Moisture (%)': 'डीफॉल्ट किमान ओलावा (%)', 'Default Max Moisture (%)': 'डीफॉल्ट कमाल ओलावा (%)',
    'Default Pump Flow (L/min)': 'डीफॉल्ट पंप प्रवाह (लिटर/मिनिट)',
    'Enable automatic threshold irrigation by default on new fields': 'नवीन शेतांमध्ये डीफॉल्टने मर्यादेनुसार स्वयंचलित सिंचन सुरू करा',
    'Telegram Chat ID': 'Telegram चॅट आयडी', 'Current Password': 'सध्याचा पासवर्ड',
    'New Password': 'नवीन पासवर्ड', 'Confirm New Password': 'नवीन पासवर्डची पुष्टी करा',
    'Email:': 'ईमेल:', 'Password:': 'पासवर्ड:', 'Close modal': 'मोडल बंद करा',
    'Open menu': 'मेनू उघडा', 'Notifications': 'सूचना', 'Refresh dashboard': 'डॅशबोर्ड रिफ्रेश करा',
  },
  hi: {
    'Demo Simulation Active': 'डेमो सिमुलेशन सक्रिय', 'Hardware Mode': 'हार्डवेयर मोड',
    'Simulated IoT readings separated from ESP8266 hardware data.': 'सिम्युलेटेड IoT रीडिंग ESP8266 हार्डवेयर डेटा से अलग हैं।',
    'Waiting for authenticated ESP8266/Arduino telemetry.': 'प्रमाणित ESP8266/Arduino टेलीमेट्री की प्रतीक्षा है।',
    'Farmer': 'किसान', 'Farm Account': 'खेत खाता', 'Demo Mode': 'डेमो मोड',
    'Loading irrigation controls...': 'सिंचाई नियंत्रण लोड हो रहे हैं...',
    'Loading perimeter security logs...': 'परिधि सुरक्षा लॉग लोड हो रहे हैं...',
    'Fetching farm weather forecast...': 'खेत का मौसम पूर्वानुमान प्राप्त हो रहा है...',
    'Demo Mode Active (Simulated IoT Telemetry)': 'डेमो मोड सक्रिय (सिम्युलेटेड IoT टेलीमेट्री)',
    'Hardware Integration Mode': 'हार्डवेयर एकीकरण मोड', 'DEMO DATA': 'डेमो डेटा', 'HARDWARE': 'हार्डवेयर',
    'Arduino/ESP8266 hardware is not required right now. Realistic soil moisture, pump cycles, and PIR/IR events are simulated and tagged separately from future hardware records.': 'अभी Arduino/ESP8266 हार्डवेयर की आवश्यकता नहीं है। मिट्टी की नमी, पंप चक्र और PIR/IR घटनाओं का अनुकरण होता है और भविष्य के हार्डवेयर रिकॉर्ड से अलग चिह्नित किया जाता है।',
    'Listening for authenticated ESP8266/Arduino sensor payloads via /api/device/* endpoints.': '/api/device/* एंडपॉइंट के ज़रिए प्रमाणित ESP8266/Arduino सेंसर डेटा की प्रतीक्षा है।',
    'Auto Mode': 'स्वचालित मोड', 'Manual Mode': 'मैन्युअल मोड', 'Mixed Modes': 'मिश्रित मोड',
    'No cycles yet': 'अभी कोई चक्र नहीं', 'Secure': 'सुरक्षित', 'Farm Location': 'खेत का स्थान',
    'Weather telemetry ready. Threshold monitoring active.': 'मौसम टेलीमेट्री तैयार है। सीमा निगरानी सक्रिय है।',
    'Running...': 'चल रहा है...', 'Never': 'कभी नहीं', 'Active': 'सक्रिय', 'Cleared': 'हटाया गया',
    'Turn ': 'बदलें ', 'Today': 'आज', 'Last 7 Days': 'पिछले 7 दिन', 'Last 30 Days': 'पिछले 30 दिन',
    'Today Irrigation Summary': 'आज का सिंचाई सारांश', 'Last 7 Days Irrigation Summary': 'पिछले 7 दिनों का सिंचाई सारांश',
    'Last 30 Days Irrigation Summary': 'पिछले 30 दिनों का सिंचाई सारांश',
    'Soil Moisture Historical Report': 'मिट्टी की नमी की ऐतिहासिक रिपोर्ट',
    'Minimum Moisture': 'न्यूनतम नमी', 'Maximum Moisture': 'अधिकतम नमी', 'Average Moisture': 'औसत नमी',
    'Total Matching Records': 'कुल मेल खाते रिकॉर्ड', 'None': 'कोई नहीं', 'Water today:': 'आज का पानी:',
    'Current Soil Moisture': 'वर्तमान मिट्टी की नमी', 'Total Fields': 'कुल खेत',
    'Online Devices': 'ऑनलाइन डिवाइस', 'Sign Out': 'साइन आउट', 'Profile & Settings': 'प्रोफ़ाइल और सेटिंग्स',
    'Loading Farm Automate System workspace...': 'Farm Automate System कार्यक्षेत्र लोड हो रहा है...',
    'Minimum Recorded': 'दर्ज न्यूनतम', 'Lowest in selected filter': 'चुने गए फ़िल्टर में सबसे कम',
    'Maximum Recorded': 'दर्ज अधिकतम', 'Highest in selected filter': 'चुने गए फ़िल्टर में सबसे अधिक',
    'Field': 'खेत', 'All Fields': 'सभी खेत', 'Status': 'स्थिति', 'All Statuses': 'सभी स्थितियाँ',
    'Dry': 'सूखा', 'Normal': 'सामान्य', 'Wet': 'गीला', 'Data Source': 'डेटा स्रोत',
    'All Sources': 'सभी स्रोत', 'Demo (Simulated)': 'डेमो (सिम्युलेटेड)', 'Hardware (ESP8266)': 'हार्डवेयर (ESP8266)',
    'Start Date': 'प्रारंभ तिथि', 'End Date': 'समाप्ति तिथि', 'Timestamp': 'समय-मुद्रा',
    'Farm / Field': 'खेत / क्षेत्र', 'Sensor ID': 'सेंसर आईडी', 'Moisture %': 'नमी %', 'Source': 'स्रोत',
    'Safety & Hardware Architecture:': 'सुरक्षा और हार्डवेयर संरचना:', 'Mode': 'मोड', 'Automatic': 'स्वचालित',
    'Manual': 'मैन्युअल', 'Min % (ON)': 'न्यूनतम % (चालू)', 'Max % (OFF)': 'अधिकतम % (बंद)',
    'Flow (L/min)': 'प्रवाह (लीटर/मिनट)', 'Start Timestamp': 'प्रारंभ समय', 'Stop Timestamp': 'रुकने का समय',
    'Duration': 'अवधि', 'Activation': 'सक्रियण', 'Est. Water': 'अनुमानित पानी',
    'Confirm Manual Pump Activation': 'पंप मैन्युअल रूप से चालू करने की पुष्टि करें',
    'Perimeter Sensor Scope:': 'परिधि सेंसर का दायरा:', 'Total Detections': 'कुल पहचान',
    'Intrusion frequency': 'घुसपैठ की आवृत्ति', 'No alarm activations.': 'कोई अलार्म सक्रिय नहीं हुआ।',
    'Farm Zone': 'खेत क्षेत्र', 'All Zones': 'सभी क्षेत्र', 'Sensor Type': 'सेंसर प्रकार', 'All Sensors': 'सभी सेंसर',
    'Event ID': 'इवेंट आईडी', 'Date & Time': 'तिथि और समय', 'Sensor': 'सेंसर', 'Alarm': 'अलार्म',
    'Notification': 'सूचना', 'Action': 'कार्रवाई', 'Surface wind': 'सतही हवा', 'Next 24h outlook': 'अगले 24 घंटे का पूर्वानुमान',
    'City / District': 'शहर / ज़िला', 'Country Code (ISO)': 'देश कोड (ISO)', 'Alert Type': 'अलर्ट प्रकार',
    'All Types': 'सभी प्रकार', 'Low Moisture': 'कम नमी', 'Pump Started': 'पंप शुरू हुआ', 'Pump Stopped': 'पंप बंद हुआ',
    'Animal Intrusion': 'पशु घुसपैठ', 'Alarm Activated': 'अलार्म सक्रिय हुआ', 'Sensor Disconnected': 'सेंसर डिस्कनेक्ट हुआ',
    'Weather Warning': 'मौसम चेतावनी', 'Severity': 'गंभीरता', 'All Severities': 'सभी गंभीरताएँ',
    'Critical': 'अति गंभीर', 'Warning': 'चेतावनी', 'Info': 'जानकारी', 'Read Status': 'पठन स्थिति',
    'All': 'सभी', 'Unread Only': 'केवल अपठित', 'Read Only': 'केवल पढ़े गए', 'Min Moisture': 'न्यूनतम नमी',
    'Max Moisture': 'अधिकतम नमी', 'Avg Moisture': 'औसत नमी', 'Water Consumed': 'उपयोग किया गया पानी',
    'Pump Hours / Cycles': 'पंप घंटे / चक्र', 'Animal Intrusions': 'पशु घुसपैठ',
    'No recent alerts.': 'कोई हालिया अलर्ट नहीं।', 'Reason': 'कारण', 'Water (L)': 'पानी (लीटर)',
    'Field / Zone': 'खेत / क्षेत्र', 'Farm': 'खेत', 'Crop & Soil': 'फसल और मिट्टी', 'Planted': 'बुवाई',
    'Thresholds': 'सीमाएँ', 'Actions': 'कार्रवाई', 'Edit field': 'खेत संपादित करें', 'Delete field': 'खेत हटाएँ',
    'Farm Name': 'खेत का नाम', 'Location': 'स्थान', 'Land Area': 'भूमि क्षेत्रफल', 'Unit': 'इकाई',
    'Acres': 'एकड़', 'Hectares': 'हेक्टेयर', 'Description': 'विवरण', 'Parent Farm': 'मुख्य खेत',
    'Field Name': 'क्षेत्र का नाम', 'Security Zone Label': 'सुरक्षा क्षेत्र का नाम', 'Crop Name': 'फसल का नाम',
    'Soil Type': 'मिट्टी का प्रकार', 'Loamy': 'दोमट', 'Clay': 'चिकनी मिट्टी', 'Sandy': 'रेतीली',
    'Silty': 'गाद वाली', 'Black Cotton': 'काली कपास मिट्टी', 'Red Laterite': 'लाल लैटेराइट', 'Other': 'अन्य',
    'Planting Date': 'बुवाई की तारीख', 'Irrigation Mode': 'सिंचाई मोड',
    'Min Moisture % (Start)': 'न्यूनतम नमी % (शुरू)', 'Max Moisture % (Stop)': 'अधिकतम नमी % (बंद)',
    'Device ID': 'डिवाइस आईडी', 'Name & Type': 'नाम और प्रकार', 'Last Heartbeat': 'अंतिम संपर्क',
    'Toggle simulated online/offline status': 'सिम्युलेटेड ऑनलाइन/ऑफ़लाइन स्थिति बदलें',
    'Generate hardware API key': 'हार्डवेयर API कुंजी बनाएँ', 'Delete device': 'डिवाइस हटाएँ',
    'Telemetry Ingestion': 'टेलीमेट्री प्राप्ति', 'Authorized Commands': 'अधिकृत कमांड',
    'Register New Sensor / Controller': 'नया सेंसर / कंट्रोलर पंजीकृत करें', 'Device Type': 'डिवाइस प्रकार',
    'Device Name': 'डिवाइस का नाम', 'Telemetry Source': 'टेलीमेट्री स्रोत',
    'Hardware (ESP8266 / Arduino)': 'हार्डवेयर (ESP8266 / Arduino)', 'Full Name': 'पूरा नाम',
    'Phone Number (for future SMS alerts)': 'फ़ोन नंबर (भविष्य के SMS अलर्ट के लिए)',
    'City / Weather Location': 'शहर / मौसम स्थान', 'State': 'राज्य', 'Country Code': 'देश कोड',
    'Enable Demo Mode Simulation': 'डेमो मोड सिमुलेशन सक्षम करें',
    'Default Min Moisture (%)': 'डिफ़ॉल्ट न्यूनतम नमी (%)', 'Default Max Moisture (%)': 'डिफ़ॉल्ट अधिकतम नमी (%)',
    'Default Pump Flow (L/min)': 'डिफ़ॉल्ट पंप प्रवाह (लीटर/मिनट)',
    'Enable automatic threshold irrigation by default on new fields': 'नए खेतों में डिफ़ॉल्ट रूप से स्वचालित सीमा सिंचाई सक्षम करें',
    'Telegram Chat ID': 'Telegram चैट आईडी', 'Current Password': 'वर्तमान पासवर्ड',
    'New Password': 'नया पासवर्ड', 'Confirm New Password': 'नए पासवर्ड की पुष्टि करें',
    'Email:': 'ईमेल:', 'Password:': 'पासवर्ड:', 'Close modal': 'मोडल बंद करें',
    'Open menu': 'मेनू खोलें', 'Refresh dashboard': 'डैशबोर्ड रिफ़्रेश करें',
  },
  gu: {
    'Demo Simulation Active': 'ડેમો સિમ્યુલેશન સક્રિય', 'Hardware Mode': 'હાર્ડવેર મોડ',
    'Simulated IoT readings separated from ESP8266 hardware data.': 'સિમ્યુલેટેડ IoT વાંચનો ESP8266 હાર્ડવેર ડેટાથી અલગ રાખવામાં આવે છે.',
    'Waiting for authenticated ESP8266/Arduino telemetry.': 'પ્રમાણિત ESP8266/Arduino ટેલિમેટ્રીની રાહ જોઈ રહ્યું છે.',
    'Farmer': 'ખેડૂત', 'Farm Account': 'ખેતર ખાતું', 'Demo Mode': 'ડેમો મોડ',
    'Loading irrigation controls...': 'સિંચાઈ નિયંત્રણો લોડ થઈ રહ્યાં છે...',
    'Loading perimeter security logs...': 'પરિમિતિ સુરક્ષા લૉગ લોડ થઈ રહ્યા છે...',
    'Fetching farm weather forecast...': 'ખેતરની હવામાન આગાહી મેળવી રહ્યા છીએ...',
    'Demo Mode Active (Simulated IoT Telemetry)': 'ડેમો મોડ સક્રિય (સિમ્યુલેટેડ IoT ટેલિમેટ્રી)',
    'Hardware Integration Mode': 'હાર્ડવેર એકીકરણ મોડ', 'DEMO DATA': 'ડેમો ડેટા', 'HARDWARE': 'હાર્ડવેર',
    'Arduino/ESP8266 hardware is not required right now. Realistic soil moisture, pump cycles, and PIR/IR events are simulated and tagged separately from future hardware records.': 'હાલ Arduino/ESP8266 હાર્ડવેરની જરૂર નથી. માટીનો ભેજ, પંપ ચક્ર અને PIR/IR ઘટનાઓનું સિમ્યુલેશન થાય છે અને ભવિષ્યના હાર્ડવેર રેકોર્ડથી અલગ ચિહ્નિત થાય છે.',
    'Listening for authenticated ESP8266/Arduino sensor payloads via /api/device/* endpoints.': '/api/device/* એન્ડપોઇન્ટ દ્વારા પ્રમાણિત ESP8266/Arduino સેન્સર ડેટાની રાહ જોવાઈ રહી છે.',
    'Auto Mode': 'સ્વચાલિત મોડ', 'Manual Mode': 'મેન્યુઅલ મોડ', 'Mixed Modes': 'મિશ્ર મોડ',
    'No cycles yet': 'હજુ કોઈ ચક્ર નથી', 'Secure': 'સુરક્ષિત', 'Farm Location': 'ખેતરનું સ્થાન',
    'Weather telemetry ready. Threshold monitoring active.': 'હવામાન ટેલિમેટ્રી તૈયાર છે. મર્યાદા નિરીક્ષણ સક્રિય છે.',
    'Running...': 'ચાલુ છે...', 'Never': 'ક્યારેય નહીં', 'Active': 'સક્રિય', 'Cleared': 'દૂર કરાયું',
    'Turn ': 'બદલો ', 'Today': 'આજે', 'Last 7 Days': 'છેલ્લા 7 દિવસ', 'Last 30 Days': 'છેલ્લા 30 દિવસ',
    'Today Irrigation Summary': 'આજનો સિંચાઈ સારાંશ', 'Last 7 Days Irrigation Summary': 'છેલ્લા 7 દિવસનો સિંચાઈ સારાંશ',
    'Last 30 Days Irrigation Summary': 'છેલ્લા 30 દિવસનો સિંચાઈ સારાંશ',
    'Soil Moisture Historical Report': 'માટીના ભેજનો ઐતિહાસિક અહેવાલ',
    'Minimum Moisture': 'લઘુત્તમ ભેજ', 'Maximum Moisture': 'મહત્તમ ભેજ', 'Average Moisture': 'સરેરાશ ભેજ',
    'Total Matching Records': 'મેળ ખાતા રેકોર્ડની કુલ સંખ્યા', 'None': 'કંઈ નહીં',
    'Water today:': 'આજનું પાણી:', 'Current Soil Moisture': 'વર્તમાન માટીનો ભેજ',
    'Total Fields': 'કુલ ખેતરો', 'Online Devices': 'ઑનલાઇન ઉપકરણો',
    'Sign Out': 'સાઇન આઉટ', 'Profile & Settings': 'પ્રોફાઇલ અને સેટિંગ્સ',
    'Loading Farm Automate System workspace...': 'Farm Automate System કાર્યસ્થળ લોડ થઈ રહ્યું છે...',
    'Minimum Recorded': 'નોંધાયેલ લઘુત્તમ', 'Lowest in selected filter': 'પસંદ કરેલા ફિલ્ટરમાં સૌથી ઓછું',
    'Maximum Recorded': 'નોંધાયેલ મહત્તમ', 'Highest in selected filter': 'પસંદ કરેલા ફિલ્ટરમાં સૌથી વધુ',
    'Field': 'ખેતર', 'All Fields': 'બધાં ખેતરો', 'Status': 'સ્થિતિ', 'All Statuses': 'બધી સ્થિતિઓ',
    'Dry': 'સૂકું', 'Normal': 'સામાન્ય', 'Wet': 'ભીનું', 'Data Source': 'ડેટાનો સ્ત્રોત',
    'All Sources': 'બધા સ્ત્રોત', 'Demo (Simulated)': 'ડેમો (સિમ્યુલેટેડ)', 'Hardware (ESP8266)': 'હાર્ડવેર (ESP8266)',
    'Start Date': 'શરૂઆતની તારીખ', 'End Date': 'અંતિમ તારીખ', 'Timestamp': 'સમયમુદ્રા',
    'Farm / Field': 'ખેતર / ક્ષેત્ર', 'Sensor ID': 'સેન્સર ID', 'Moisture %': 'ભેજ %', 'Source': 'સ્ત્રોત',
    'Safety & Hardware Architecture:': 'સલામતી અને હાર્ડવેર રચના:', 'Mode': 'મોડ', 'Automatic': 'સ્વચાલિત',
    'Manual': 'મેન્યુઅલ', 'Min % (ON)': 'લઘુત્તમ % (ચાલુ)', 'Max % (OFF)': 'મહત્તમ % (બંધ)',
    'Flow (L/min)': 'પ્રવાહ (લિટર/મિનિટ)', 'Start Timestamp': 'શરૂઆતનો સમય', 'Stop Timestamp': 'બંધ થવાનો સમય',
    'Duration': 'સમયગાળો', 'Activation': 'સક્રિયકરણ', 'Est. Water': 'અંદાજિત પાણી',
    'Confirm Manual Pump Activation': 'પંપ મેન્યુઅલી ચાલુ કરવાની પુષ્ટિ કરો',
    'Perimeter Sensor Scope:': 'પરિમિતિ સેન્સરનો વ્યાપ:', 'Total Detections': 'કુલ શોધ',
    'Intrusion frequency': 'ઘૂસણખોરીની આવર્તનતા', 'No alarm activations.': 'કોઈ એલાર્મ સક્રિય થયું નથી.',
    'Farm Zone': 'ખેતરનો વિસ્તાર', 'All Zones': 'બધા વિસ્તાર', 'Sensor Type': 'સેન્સરનો પ્રકાર',
    'All Sensors': 'બધા સેન્સર', 'Event ID': 'ઘટના ID', 'Date & Time': 'તારીખ અને સમય',
    'Sensor': 'સેન્સર', 'Alarm': 'એલાર્મ', 'Notification': 'સૂચના', 'Action': 'ક્રિયા',
    'Surface wind': 'સપાટી પરનો પવન', 'Next 24h outlook': 'આગામી 24 કલાકની આગાહી',
    'City / District': 'શહેર / જિલ્લો', 'Country Code (ISO)': 'દેશ કોડ (ISO)',
    'Alert Type': 'ચેતવણીનો પ્રકાર', 'All Types': 'બધા પ્રકાર', 'Low Moisture': 'ઓછો ભેજ',
    'Pump Started': 'પંપ શરૂ થયો', 'Pump Stopped': 'પંપ બંધ થયો', 'Animal Intrusion': 'પ્રાણીની ઘૂસણખોરી',
    'Alarm Activated': 'એલાર્મ સક્રિય થયું', 'Sensor Disconnected': 'સેન્સરનું જોડાણ તૂટ્યું',
    'Weather Warning': 'હવામાનની ચેતવણી', 'Severity': 'તીવ્રતા', 'All Severities': 'બધી તીવ્રતાઓ',
    'Critical': 'અતિ ગંભીર', 'Warning': 'ચેતવણી', 'Info': 'માહિતી', 'Read Status': 'વાંચવાની સ્થિતિ',
    'All': 'બધું', 'Unread Only': 'ફક્ત ન વાંચેલી', 'Read Only': 'ફક્ત વાંચેલી',
    'Min Moisture': 'લઘુત્તમ ભેજ', 'Max Moisture': 'મહત્તમ ભેજ', 'Avg Moisture': 'સરેરાશ ભેજ',
    'Water Consumed': 'વપરાયેલું પાણી', 'Pump Hours / Cycles': 'પંપના કલાકો / ચક્ર',
    'Animal Intrusions': 'પ્રાણીની ઘૂસણખોરી', 'No recent alerts.': 'તાજેતરની કોઈ ચેતવણી નથી.',
    'Reason': 'કારણ', 'Water (L)': 'પાણી (લિટર)', 'Field / Zone': 'ખેતર / વિસ્તાર', 'Farm': 'ખેતર',
    'Crop & Soil': 'પાક અને માટી', 'Planted': 'વાવેતર', 'Thresholds': 'મર્યાદાઓ', 'Actions': 'ક્રિયાઓ',
    'Edit field': 'ખેતર સંપાદિત કરો', 'Delete field': 'ખેતર કાઢી નાખો', 'Farm Name': 'ખેતરનું નામ',
    'Location': 'સ્થાન', 'Land Area': 'જમીનનું ક્ષેત્રફળ', 'Unit': 'એકમ', 'Acres': 'એકર',
    'Hectares': 'હેક્ટર', 'Description': 'વર્ણન', 'Parent Farm': 'મુખ્ય ખેતર', 'Field Name': 'ક્ષેત્રનું નામ',
    'Security Zone Label': 'સુરક્ષા વિસ્તારનું નામ', 'Crop Name': 'પાકનું નામ', 'Soil Type': 'માટીનો પ્રકાર',
    'Loamy': 'ગોરાડુ', 'Clay': 'ચીકણી માટી', 'Sandy': 'રેતાળ', 'Silty': 'કાંપવાળી',
    'Black Cotton': 'કાળી કપાસની માટી', 'Red Laterite': 'લાલ લેટરાઇટ', 'Other': 'અન્ય',
    'Planting Date': 'વાવેતરની તારીખ', 'Irrigation Mode': 'સિંચાઈનો મોડ',
    'Min Moisture % (Start)': 'લઘુત્તમ ભેજ % (શરૂ)', 'Max Moisture % (Stop)': 'મહત્તમ ભેજ % (બંધ)',
    'Device ID': 'ઉપકરણ ID', 'Name & Type': 'નામ અને પ્રકાર', 'Last Heartbeat': 'છેલ્લો સંપર્ક',
    'Toggle simulated online/offline status': 'સિમ્યુલેટેડ ઑનલાઇન/ઑફલાઇન સ્થિતિ બદલો',
    'Generate hardware API key': 'હાર્ડવેર API કી બનાવો', 'Delete device': 'ઉપકરણ કાઢી નાખો',
    'Telemetry Ingestion': 'ટેલિમેટ્રી પ્રાપ્ત કરવી', 'Authorized Commands': 'અધિકૃત આદેશો',
    'Register New Sensor / Controller': 'નવું સેન્સર / કંટ્રોલર નોંધો', 'Device Type': 'ઉપકરણનો પ્રકાર',
    'Device Name': 'ઉપકરણનું નામ', 'Telemetry Source': 'ટેલિમેટ્રી સ્ત્રોત',
    'Hardware (ESP8266 / Arduino)': 'હાર્ડવેર (ESP8266 / Arduino)', 'Full Name': 'પૂરું નામ',
    'Phone Number (for future SMS alerts)': 'ફોન નંબર (ભવિષ્યની SMS સૂચનાઓ માટે)',
    'City / Weather Location': 'શહેર / હવામાનનું સ્થાન', 'State': 'રાજ્ય', 'Country Code': 'દેશનો કોડ',
    'Enable Demo Mode Simulation': 'ડેમો મોડ સિમ્યુલેશન સક્ષમ કરો',
    'Default Min Moisture (%)': 'ડિફૉલ્ટ લઘુત્તમ ભેજ (%)', 'Default Max Moisture (%)': 'ડિફૉલ્ટ મહત્તમ ભેજ (%)',
    'Default Pump Flow (L/min)': 'ડિફૉલ્ટ પંપ પ્રવાહ (લિટર/મિનિટ)',
    'Enable automatic threshold irrigation by default on new fields': 'નવા ખેતરોમાં ડિફૉલ્ટ રીતે સ્વચાલિત મર્યાદા સિંચાઈ સક્ષમ કરો',
    'Telegram Chat ID': 'Telegram ચેટ ID', 'Current Password': 'વર્તમાન પાસવર્ડ',
    'New Password': 'નવો પાસવર્ડ', 'Confirm New Password': 'નવા પાસવર્ડની પુષ્ટિ કરો',
    'Email:': 'ઈમેઇલ:', 'Password:': 'પાસવર્ડ:', 'Close modal': 'મોડલ બંધ કરો',
    'Open menu': 'મેનૂ ખોલો', 'Refresh dashboard': 'ડેશબોર્ડ રિફ્રેશ કરો',
  },
};

function normalizeText(text) {
  return text.replace(/\s+/g, ' ').trim();
}

function translateText(text, language) {
  const phrase = normalizeText(text);
  const translated = pagePhrases[language]?.[phrase];
  if (!translated) return text;
  const leading = text.match(/^\s*/)?.[0] || '';
  const trailing = text.match(/\s*$/)?.[0] || '';
  return `${leading}${translated}${trailing}`;
}

function localizeNode(node, language) {
  if (typeof node === 'string') return translateText(node, language);
  if (Array.isArray(node)) return node.map((child) => localizeNode(child, language));
  if (!isValidElement(node)) return node;

  const props = { ...node.props };
  for (const attribute of ['title', 'placeholder', 'aria-label', 'alt', 'label', 'name']) {
    if (typeof props[attribute] === 'string') {
      props[attribute] = translateText(props[attribute], language);
    }
  }
  if (props.children !== undefined) props.children = localizeNode(props.children, language);
  return cloneElement(node, props);
}

export function LocalizedContent({ children }) {
  const { language } = useLanguage();
  return localizeNode(children, language);
}

export const LANGUAGE_OPTIONS = [
  { code: 'en', name: 'English', short: 'EN' },
  { code: 'hi', name: 'हिन्दी', short: 'हि' },
  { code: 'mr', name: 'मराठी', short: 'म' },
  { code: 'gu', name: 'ગુજરાતી', short: 'ગુ' },
];

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(() => localStorage.getItem('smartfarm_language') || 'en');

  useEffect(() => {
    localStorage.setItem('smartfarm_language', language);
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = (code) => {
    if (translations[code]) setLanguageState(code);
  };

  const value = useMemo(() => ({
    language,
    setLanguage,
    t: (key) => translations[language]?.[key] || translations.en[key] || key,
  }), [language]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used within a LanguageProvider');
  return context;
}
