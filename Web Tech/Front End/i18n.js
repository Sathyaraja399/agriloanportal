// --- Tamil + English (i18n) Support for Smart Agri Loan Portal ---
(function () {
    const STORAGE_KEY = 'portalLang';
    const originalTextMap = new WeakMap();
    const originalPlaceholderMap = new WeakMap();
    let currentLang = localStorage.getItem(STORAGE_KEY) === 'ta' ? 'ta' : 'en';
    let isTranslating = false;

    const TA_DICT = {
        'Support Available': 'உதவி கிடைக்கும்',
        'Why Choose Smart Agri Loan Portal?': 'ஏன் ஸ்மார்ட் வேளாண் கடன் இணையதளத்தைத் தேர்ந்தெடுக்க வேண்டும்?',
        'Seamless, paperless, and rapid agriculture financing to help your farm grow. Apply for Irrigation, Vehicle, Animal, or Land loans instantly from anywhere.': 'உங்கள் பண்ணை வளர தடையற்ற, காகிதமில்லா மற்றும் விரைவான வேளாண் நிதியுதவி. பாசனம், வாகனம், கால்நடை அல்லது நிலக் கடன்களுக்கு எங்கிருந்தும் உடனடியாக விண்ணப்பிக்கவும்.',
        'Instant Approval': 'உடனடி ஒப்புதல்',
        'Get your loan approved in minutes with our AI-powered assessment system.': 'எங்கள் AI மதிப்பீட்டு அமைப்பு மூலம் சில நிமிடங்களில் உங்கள் கடனுக்கு ஒப்புதல் பெறுங்கள்.',
        'Secure & Transparent': 'பாதுகாப்பான மற்றும் வெளிப்படையானது',
        'Flexible Terms': 'நெகிழ்வான நிபந்தனைகள்',
        'Choose from various loan types and repayment schedules that fit your farming cycle.': 'உங்கள் விவசாய சுழற்சிக்கு ஏற்ற பல்வேறு கடன் வகைகள் மற்றும் திருப்பிச் செலுத்தும் திட்டங்களைத் தேர்வு செய்யவும்.',
        'Mobile First': 'மொபைலுக்கு ஏற்றது',
        'Apply and manage your loans from anywhere using our responsive web portal.': 'எங்கள் இணையதளத்தைப் பயன்படுத்தி எங்கிருந்தும் கடன்களுக்கு விண்ணப்பித்து நிர்வகிக்கலாம்.',
        'Our Impact in Numbers': 'எண்ணிக்கையில் எங்கள் தாக்கம்',
        'Happy Farmers': 'மகிழ்ச்சியான விவசாயிகள்',
        'Loans Disbursed': 'வழங்கப்பட்ட கடன்கள்',
        'Ready to Grow Your Farm?': 'உங்கள் பண்ணையை வளர்க்கத் தயாரா?',
        'Join thousands of farmers who have transformed their agricultural operations with Smart Agri Loan Portal.': 'ஸ்மார்ட் வேளாண் கடன் இணையதளத்துடன் தங்கள் விவசாயத்தை மாற்றியமைத்த ஆயிரக்கணக்கான விவசாயிகளுடன் இணையுங்கள்.',
        'Get Started Free': 'இலவசமாகத் தொடங்கவும்',
        'Proceed to Apply': 'விண்ணப்பிக்கத் தொடரவும்',
        'Application': 'விண்ணப்பம்',
        'Choose Loan Category': 'கடன் வகையைத் தேர்ந்தெடுக்கவும்',
        'Select the type of financing that best fits your farm\'s needs.': 'உங்கள் பண்ணையின் தேவைக்கு மிகவும் பொருத்தமான நிதியுதவி வகையைத் தேர்ந்தெடுக்கவும்.',
        'Pumpsets, Drip lines, Borewells': 'பம்ப்செட், சொட்டுநீர் குழாய், ஆழ்துளை கிணறு',
        'Tractors, Harvesters, Tillers': 'டிராக்டர், அறுவடை இயந்திரம், டில்லர்',
        'Dairy Cows, Poultry, Goats': 'பால் மாடுகள், கோழி, ஆடுகள்',
        'Purchase, Leveling, Fencing': 'கொள்முதல், சமப்படுத்துதல், வேலி',
        'Land Management': 'நில மேலாண்மை',

        // EMI Calculator
        'Smart EMI Calculator': 'ஸ்மார்ட் EMI கணக்கிடுவான்',
        'Plan your agricultural loan effortlessly before applying.': 'விண்ணப்பிக்கும் முன் உங்கள் வேளாண் கடனை எளிதாகத் திட்டமிடுங்கள்.',
        'Loan Amount (₹)': 'கடன் தொகை (₹)',
        'Interest Rate (% p.a.)': 'வட்டி விகிதம் (% ஆண்டுக்கு)',
        'Loan Tenure (Years)': 'கடன் காலம் (ஆண்டுகள்)',
        'Equated Monthly Installment (EMI)': 'சம மாதாந்திரத் தவணை (EMI)',
        'Principal': 'அசல்',
        'Principal Amount': 'அசல் தொகை',
        'Interest': 'வட்டி',
        'Total Interest': 'மொத்த வட்டி',
        'Total Payment (Principal + Interest)': 'மொத்தத் தொகை (அசல் + வட்டி)',

        // AI Suggestions
        'AI Loan Suggestions': 'AI கடன் பரிந்துரைகள்',
        'Get personalized loan recommendations based on your profile.': 'உங்கள் சுயவிவரத்தின் அடிப்படையில் தனிப்பயனாக்கப்பட்ட கடன் பரிந்துரைகளைப் பெறுங்கள்.',
        'Farm Size (Acres)': 'பண்ணை அளவு (ஏக்கர்)',
        'Current Equipment': 'தற்போதைய உபகரணங்கள்',
        'Get AI Suggestions': 'AI பரிந்துரைகளைப் பெறுக',
        'Get AI Advice': 'AI ஆலோசனை பெறுக',
        'AI Loan Score': 'AI கடன் மதிப்பெண்',
        'Eligibility Trend': 'தகுதிப் போக்கு',
        'Recommended Loans:': 'பரிந்துரைக்கப்பட்ட கடன்கள்:',
        'Rice': 'நெல்',
        'Wheat': 'கோதுமை',
        'Cotton': 'பருத்தி',
        'Sugarcane': 'கரும்பு',

        // Auth extras
        'Admin Portal': 'நிர்வாகி இணையதளம்',
        'Authorized Personnel Only': 'அங்கீகரிக்கப்பட்ட பணியாளர்கள் மட்டுமே',
        'Secure Authentication': 'பாதுகாப்பான அங்கீகாரம்',
        'Create Password': 'கடவுச்சொல்லை உருவாக்குக',
        'Complete Registration': 'பதிவை முடிக்கவும்',
        'Mobile': 'மொபைல்',
        'ID': 'ஐடி',

        // Exact HTML entity forms
        'Recent Activity & Audit Log': 'சமீபத்திய செயல்பாடு & தணிக்கை பதிவு',
        'Applicant & Loan Management': 'விண்ணப்பதாரர் & கடன் மேலாண்மை',

        // Brand & Splash
        'Smart Agri Loan Portal': 'ஸ்மார்ட் வேளாண் கடன் இணையதளம்',
        'Modern farm finance, simplified with intelligent loan guidance.': 'புத்திசாலித்தனமான கடன் வழிகாட்டுதலுடன் நவீன விவசாய நிதி எளிமையாக்கப்பட்டது.',
        'Secure, fast, and elegant lending for every farmer.': 'ஒவ்வொரு விவசாயிக்கும் பாதுகாப்பான, விரைவான மற்றும் எளிமையான கடன் சேவை.',

        // Navbar
        'Home': 'முகப்பு',
        'Apply Loan': 'கடன் விண்ணப்பம்',
        'EMI Calculator': 'EMI கணக்கிடுவான்',
        'AI Suggestions': 'AI பரிந்துரைகள்',
        'Login': 'உள்நுழைக',
        'Admin': 'நிர்வாகி',
        'My Dashboard': 'எனது டாஷ்போர்டு',
        'Dark': 'இருள்',
        'Light': 'ஒளி',
        'Voice': 'குரல்',

        // Landing / Hero
        'Empowering Farmers with': 'விவசாயிகளை வலுப்படுத்தும்',
        'Smart Loans': 'ஸ்மார்ட் கடன்கள்',
        'Apply Now': 'இப்போதே விண்ணப்பிக்கவும்',
        'Get Started': 'தொடங்கவும்',
        'Calculate EMI': 'EMI கணக்கிடுக',
        'Fast Approval': 'விரைவான ஒப்புதல்',
        'Secure Process': 'பாதுகாப்பான செயல்முறை',
        'Low Interest': 'குறைந்த வட்டி',
        'Bank-level security with complete transparency in interest rates and fees.': 'வட்டி விகிதங்கள் மற்றும் கட்டணங்களில் முழுமையான வெளிப்படைத்தன்மையுடன் வங்கி அளவிலான பாதுகாப்பு.',

        // Auth & Modals
        'Farmer Login': 'விவசாயி உள்நுழைவு',
        'Admin Login': 'நிர்வாகி உள்நுழைவு',
        'Farmer Registration': 'விவசாயி பதிவு',
        'Mobile Number or Email': 'மொபைல் எண் அல்லது மின்னஞ்சல்',
        'Secure Password': 'பாதுகாப்பான கடவுச்சொல்',
        'Password': 'கடவுச்சொல்',
        'Login to Portal': 'இணையதளத்தில் உள்நுழைக',
        'New Farmer?': 'புதிய விவசாயியா?',
        'Register Now': 'இப்போதே பதிவு செய்க',
        'Already have an account?': 'ஏற்கனவே கணக்கு உள்ளதா?',
        'Full Name': 'முழு பெயர்',
        'Full Name (As per Aadhaar)': 'முழு பெயர் (ஆதார் அட்டையின்படி)',
        'Mobile Number': 'மொபைல் எண்',
        'Email': 'மின்னஞ்சல்',
        'Register': 'பதிவு செய்க',
        'Create Account': 'கணக்கை உருவாக்கவும்',
        'Administrator ID': 'நிர்வாகி ஐடி',
        'Master Password': 'முதன்மை கடவுச்சொல்',
        'Login as Admin': 'நிர்வாகியாக உள்நுழைக',

        // Farmer Dashboard
        'Navigation': 'வழிசெலுத்தல்',
        'My Applications': 'எனது விண்ணப்பங்கள்',
        'Apply New Loan': 'புதிய கடன் விண்ணப்பம்',
        'Profile Settings': 'சுயவிவர அமைப்புகள்',
        'Notifications': 'அறிவிப்புகள்',
        'Logout': 'வெளியேறு',
        'Welcome back,': 'மீண்டும் வருக,',
        'Farmer': 'விவசாயி',
        'Track and manage your agricultural loan applications below.': 'உங்கள் வேளாண் கடன் விண்ணப்பங்களை கீழே கண்காணித்து நிர்வகிக்கவும்.',
        'Analytics & Performance': 'பகுப்பாய்வு மற்றும் செயல்திறன்',
        'Total Loans': 'மொத்த கடன்கள்',
        'Active Amount': 'செயலில் உள்ள தொகை',
        'Approval Rate': 'ஒப்புதல் விகிதம்',
        'Recent Activity & Audit Log': 'சமீபத்திய செயல்பாடு மற்றும் தணிக்கை பதிவு',
        'Refresh': 'புதுப்பிக்கவும்',
        'Loading activity...': 'செயல்பாடு ஏற்றப்படுகிறது...',
        'No activity recorded yet.': 'இன்னும் எந்த செயல்பாடும் பதிவு செய்யப்படவில்லை.',
        'No active applications found. Apply for a loan to see progress here.': 'செயலில் உள்ள விண்ணப்பங்கள் இல்லை. முன்னேற்றத்தைக் காண கடனுக்கு விண்ணப்பிக்கவும்.',
        'View Details': 'விவரங்களைக் காண்க',
        'Loan Application Details': 'கடன் விண்ணப்ப விவரங்கள்',
        'Application Ref ID': 'விண்ணப்ப குறிப்பு எண்',
        'Loan Category': 'கடன் வகை',
        'Requested Amount': 'கோரப்பட்ட தொகை',
        'Application Date': 'விண்ணப்ப தேதி',
        'Current Status': 'தற்போதைய நிலை',
        'Admin Remarks:': 'நிர்வாகி குறிப்புகள்:',
        'Uploaded Documents': 'பதிவேற்றப்பட்ட ஆவணங்கள்',
        'Status History & Admin Remarks': 'நிலை வரலாறு & நிர்வாகி குறிப்புகள்',
        'Personal & Address Details': 'தனிப்பட்ட மற்றும் முகவரி விவரங்கள்',
        'Agricultural Details': 'விவசாய விவரங்கள்',
        'Financial Details': 'நிதி விவரங்கள்',
        'Irrigation Details': 'பாசன விவரங்கள்',
        'Vehicle / Machinery Details': 'வாகன / இயந்திர விவரங்கள்',
        'Livestock Details': 'கால்நடை விவரங்கள்',
        'Land Loan Details': 'நிலக் கடன் விவரங்கள்',
        'Loading application details...': 'விண்ணப்ப விவரங்கள் ஏற்றப்படுகின்றன...',

        // Profile Settings
        'Update your farmer profile and login details securely.': 'உங்கள் விவசாயி சுயவிவரம் மற்றும் உள்நுழைவு விவரங்களை பாதுகாப்பாக புதுப்பிக்கவும்.',
        'New Password': 'புதிய கடவுச்சொல்',
        'Confirm New Password': 'புதிய கடவுச்சொல்லை உறுதி செய்க',
        'Refresh Profile': 'சுயவிவரத்தை புதுப்பிக்கவும்',
        'Save Changes': 'மாற்றங்களைச் சேமிக்கவும்',

        // Admin Dashboard
        'Admin Control': 'நிர்வாகி கட்டுப்பாடு',
        'Pending Verification': 'சரிபார்ப்பு நிலுவையில்',
        'All Applications': 'அனைத்து விண்ணப்பங்களும்',
        'All Loan Applications': 'அனைத்து கடன் விண்ணப்பங்களும்',
        'All Farmers': 'அனைத்து விவசாயிகள்',
        'All Registered Farmers': 'பதிவுசெய்யப்பட்ட அனைத்து விவசாயிகள்',
        'Disbursed Loans': 'வழங்கப்பட்ட கடன்கள்',
        'Rejected Records': 'நிராகரிக்கப்பட்ட பதிவுகள்',
        'System Analytics': 'அமைப்பு பகுப்பாய்வு',
        'Exit Portal': 'இணையதளத்திலிருந்து வெளியேறு',
        'Ref ID': 'குறிப்பு எண்',
        'Applicant': 'விண்ணப்பதாரர்',
        'Contact': 'தொடர்பு',
        'Category': 'வகை',
        'Amount Req.': 'கோரிய தொகை',
        'Status': 'நிலை',
        'Disbursed On': 'வழங்கப்பட்ட தேதி',
        'Action': 'செயல்',
        'Total Applications': 'மொத்த விண்ணப்பங்கள்',
        'Total Requested': 'மொத்த கோரப்பட்ட தொகை',
        'Total Requested Amount': 'மொத்த கோரப்பட்ட தொகை',
        'Total Farmers': 'மொத்த விவசாயிகள்',
        'Approved Loans': 'ஒப்புதல் பெற்ற கடன்கள்',
        'Rejected Loans': 'நிராகரிக்கப்பட்ட கடன்கள்',
        'Pending Count': 'நிலுவை எண்ணிக்கை',
        'Disbursed Amount': 'வழங்கப்பட்ட தொகை',
        'Disburse': 'வழங்குக',
        'Approve': 'ஒப்புதல் அளி',
        'Keep Pending': 'நிலுவையில் வைத்திரு',
        'Reject': 'நிராகரி',
        'Verify': 'சரிபார்',
        'Save Status Update': 'நிலை புதுப்பிப்பைச் சேமி',
        'Applicant & Loan Management': 'விண்ணப்பதாரர் & கடன் மேலாண்மை',
        'Update Status & Add Remarks': 'நிலையை புதுப்பி & குறிப்புகளைச் சேர்',
        'Uploaded Documents (Secure Verification)': 'பதிவேற்றப்பட்ட ஆவணங்கள் (பாதுகாப்பான சரிபார்ப்பு)',
        'Application Status History': 'விண்ணப்ப நிலை வரலாறு',
        'No loan applications found.': 'கடன் விண்ணப்பங்கள் எதுவும் இல்லை.',
        'No registered farmers found.': 'பதிவுசெய்யப்பட்ட விவசாயிகள் யாரும் இல்லை.',
        'No documents uploaded for this application.': 'இந்த விண்ணப்பத்திற்கு ஆவணங்கள் எதுவும் பதிவேற்றப்படவில்லை.',

        // Status Badges
        'Pending': 'நிலுவையில்',
        'Approved': 'ஒப்புதல்',
        'Rejected': 'நிராகரிக்கப்பட்டது',
        'Active': 'செயலில்',
        'Active (Disbursed)': 'செயலில் (வழங்கப்பட்டது)',
        'Disbursed': 'வழங்கப்பட்டது',
        'Verified': 'சரிபார்க்கப்பட்டது',

        // Notifications
        'Admin Notifications': 'நிர்வாகி அறிவிப்புகள்',
        'My Notifications': 'எனது அறிவிப்புகள்',
        'Loading notifications...': 'அறிவிப்புகள் ஏற்றப்படுகின்றன...',
        'No notifications yet.': 'இன்னும் அறிவிப்புகள் இல்லை.',
        'NEW': 'புதியது',

        // Loan Types & Wizard
        'Irrigation': 'பாசனம்',
        'Vehicle': 'வாகனம்',
        'Livestock': 'கால்நடை',
        'Land': 'நிலம்',
        'Irrigation Loan Application': 'பாசன கடன் விண்ணப்பம்',
        'Machinery Loan Application': 'இயந்திர கடன் விண்ணப்பம்',
        'Livestock Loan Application': 'கால்நடை கடன் விண்ணப்பம்',
        'Land Management Loan': 'நில மேலாண்மை கடன்',
        '1. Personal Identity': '1. தனிப்பட்ட அடையாளம்',
        'Date of Birth': 'பிறந்த தேதி',
        'Gender': 'பாலினம்',
        'Male': 'ஆண்',
        'Female': 'பெண்',
        'Other': 'மற்றவை',
        'Aadhaar Number': 'ஆதார் எண்',
        'PAN Number': 'PAN எண்',
        '2. Residential Address': '2. குடியிருப்பு முகவரி',
        'Complete Address / House No.': 'முழு முகவரி / வீட்டு எண்',
        'Village / City': 'கிராமம் / நகரம்',
        'Taluk / Mandal': 'தாலுகா / வட்டம்',
        'District': 'மாவட்டம்',
        'State': 'மாநிலம்',
        'Postal Pincode': 'அஞ்சல் குறியீடு (பின்கோடு)',
        '3. Agricultural Profile': '3. விவசாய விவரம்',
        'Land Ownership Type': 'நில உரிமை வகை',
        'Owned (Self)': 'சொந்த நிலம்',
        'Leased/Tenant': 'குத்தகை நிலம்',
        'Total Cultivable Area (Acres)': 'மொத்த சாகுபடி பரப்பளவு (ஏக்கர்)',
        'Land Soil Type': 'நில மண் வகை',
        'Wet Land': 'நன்செய் நிலம்',
        'Dry Land': 'புன்செய் நிலம்',
        'Mixed': 'கலப்பு நிலம்',
        'Primary Crops Cultivated': 'முக்கிய பயிர்கள்',
        '4. Financial Footprint': '4. நிதி விவரங்கள்',
        'Estimated Annual Income (₹)': 'மதிப்பிடப்பட்ட ஆண்டு வருமானம் (₹)',
        'Annual Income (₹)': 'ஆண்டு வருமானம் (₹)',
        'Outstanding Loan Amounts (₹)': 'நிலுவை கடன் தொகை (₹)',
        'Bank Account Number': 'வங்கி கணக்கு எண்',
        'Bank IFSC Code': 'வங்கி IFSC குறியீடு',
        'Irrigation Project Details': 'பாசன திட்ட விவரங்கள்',
        'System Type': 'அமைப்பு வகை',
        'Drip Irrigation Setup': 'சொட்டு நீர் பாசன அமைப்பு',
        'Sprinkler System': 'தெளிப்பு நீர் பாசனம்',
        'Solar Water Pump': 'சூரிய சக்தி நீர் பம்ப்',
        'Borewell Drilling': 'ஆழ்துளை கிணறு',
        'Underground Pipeline': 'நிலத்தடி குழாய் அமைப்பு',
        'Vendor/Supplier Name': 'விற்பனையாளர் / சப்ளையர் பெயர்',
        'Total Estimated Quotation (₹)': 'மொத்த மதிப்பிடப்பட்ட விலைப்புள்ளி (₹)',
        'Loan Amount Required (₹)': 'தேவையான கடன் தொகை (₹)',
        'Machinery/Vehicle Selection': 'இயந்திரம் / வாகனத் தேர்வு',
        'Asset Type': 'சொத்து வகை',
        'Heavy Tractor': 'கனரக டிராக்டர்',
        'Mini Tractor': 'மினி டிராக்டர்',
        'Power Tiller': 'பவர் டில்லர்',
        'Combine Harvester': 'கம்பைன் அறுவடை இயந்திரம்',
        'Preferred Brand': 'விரும்பும் பிராண்ட்',
        'Dealer Name': 'டீலர் பெயர்',
        'Machinery Financing': 'இயந்திர நிதியுதவி',
        'On-road Price Quotation (₹)': 'ஆன்-ரோடு விலை மதிப்பீடு (₹)',
        'Margin / Down Payment (₹)': 'முன்பணம் (₹)',
        'Net Loan Required (₹)': 'நிகர கடன் தேவை (₹)',
        'Livestock Procurement': 'கால்நடை கொள்முதல்',
        'Dairy Cattle (Cow/Buffalo)': 'பால் கால்நடை (மாடு/எருமை)',
        'Goatery / Sheep': 'ஆடு வளர்ப்பு',
        'Poultry Farm': 'கோழிப் பண்ணை',
        'Specific Breed': 'இனம்',
        'Quantity (Number of units/heads)': 'எண்ணிக்கை',
        'Livestock Economics': 'கால்நடை பொருளாதாரம்',
        'Cost per Animal/Unit (₹)': 'ஒரு விலங்கின் விலை (₹)',
        'Total Capital Required (₹)': 'மொத்த மூலதனத் தேவை (₹)',
        'Expected Daily Yield/Revenue': 'எதிர்பார்க்கப்படும் தினசரி வருவாய்',
        'Shed / Infrastructure Cost (₹)': 'கொட்டகை / கட்டமைப்பு செலவு (₹)',
        'Land Development / Purchase': 'நில மேம்பாடு / கொள்முதல்',
        'Purpose': 'நோக்கம்',
        'New Land Purchase': 'புதிய நிலம் வாங்குதல்',
        'Land Leveling': 'நிலம் சமப்படுத்துதல்',
        'Fencing & Boundary': 'வேலி மற்றும் எல்லை',
        'Area Involved (Acres)': 'பரப்பளவு (ஏக்கர்)',
        'Survey Number / Location': 'சர்வே எண் / இடம்',
        'Capital Required (₹)': 'மூலதனத் தேவை (₹)',
        'Final Step: E-KYC & Documents': 'இறுதி படி: E-KYC & ஆவணங்கள்',
        'Securely upload clear photos or PDFs (Max 5MB each).': 'தெளிவான புகைப்படங்கள் அல்லது PDF கோப்புகளை பாதுகாப்பாக பதிவேற்றவும் (அதிகபட்சம் 5MB).',
        'Aadhaar Card (Front & Back)': 'ஆதார் அட்டை (முன் & பின்)',
        'PAN Card': 'PAN அட்டை',
        'Land Record (Patta/Chitta)': 'நில ஆவணம் (பட்டா/சிட்டா)',
        'Bank Passbook / Cancelled Cheque': 'வங்கி பாஸ்புக் / ரத்து செய்யப்பட்ட காசோலை',
        'Previous': 'முந்தையது',
        'Continue': 'தொடர்க',
        'Submit Securely': 'பாதுகாப்பாக சமர்ப்பிக்கவும்',

        // AI & EMI
        'Primary Crop': 'முக்கிய பயிர்',
        'Annual Income': 'ஆண்டு வருமானம்',
        'Name': 'பெயர்',
        'Location': 'இடம்',
        'Registered': 'பதிவு தேதி',
    };

    const PLACEHOLDER_DICT = {
        'Enter mobile number or email': 'மொபைல் எண் அல்லது மின்னஞ்சலை உள்ளிடவும்',
        'Enter your password': 'உங்கள் கடவுச்சொல்லை உள்ளிடவும்',
        'Enter your full name': 'உங்கள் முழு பெயரை உள்ளிடவும்',
        'Enter 10-digit mobile number': '10 இலக்க மொபைல் எண்ணை உள்ளிடவும்',
        'Leave blank to keep current password': 'தற்போதைய கடவுச்சொல்லை வைத்திருக்க காலியாக விடவும்',
        'Repeat new password': 'புதிய கடவுச்சொல்லை மீண்டும் உள்ளிடவும்',
        '12-digit UIDAI': '12 இலக்க ஆதார் எண்',
        '10-character Alpha-numeric': '10 எழுத்து எண்-எழுத்து குறியீடு',
        'e.g. Rice, Wheat, Cotton': 'எ.கா. நெல், கோதுமை, பருத்தி',
        '0 if none': 'இல்லை என்றால் 0',
        'e.g. Mahindra, John Deere': 'எ.கா. மஹிந்திரா, ஜான் டீர்',
        'e.g. Holstein, Murrah': 'எ.கா. ஹோல்ஸ்டீன், முர்ரா',
        'Liters or ₹': 'லிட்டர் அல்லது ₹',
        'If applicable': 'பொருந்தினால்',
        'Enter admin remarks (saved to MySQL history & visible to farmer)...': 'நிர்வாகி குறிப்புகளை உள்ளிடவும் (MySQL வரலாற்றில் சேமிக்கப்பட்டு விவசாயிக்குத் தெரியும்)...',
    };

    // Build reverse Tamil -> English dictionaries so switching back to English ALWAYS works 100%
    const EN_DICT = {};
    for (const [en, ta] of Object.entries(TA_DICT)) {
        if (ta && !EN_DICT[ta]) EN_DICT[ta] = en;
    }
    const EN_PLACEHOLDER_DICT = {};
    for (const [en, ta] of Object.entries(PLACEHOLDER_DICT)) {
        if (ta && !EN_PLACEHOLDER_DICT[ta]) EN_PLACEHOLDER_DICT[ta] = en;
    }

    const TAMIL_CHAR_RE = /[\u0B80-\u0BFF]/;

    function shouldSkipNode(node) {
        if (!node || !node.parentElement) return true;
        const tag = node.parentElement.tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA') return true;
        if (node.parentElement.id === 'lang-btn-en' || node.parentElement.id === 'lang-btn-ta') return true;
        if (node.parentElement.closest && node.parentElement.closest('#lang-selector')) return true;
        return false;
    }

    function translateDynamicToTamil(trimmed) {
        let m;
        if ((m = trimmed.match(/^Step\s+(\d+)\s+of\s+(\d+)$/i))) {
            return `படி ${m[1]} / ${m[2]}`;
        }
        if ((m = trimmed.match(/^(\d+)\s+Yrs?$/i))) {
            return `${m[1]} ஆண்டுகள்`;
        }
        if (/^Backend:\s*checking/i.test(trimmed)) {
            return 'பின்னணி: சரிபார்க்கப்படுகிறது...';
        }
        if (/^Backend:\s*online/i.test(trimmed)) {
            return 'பின்னணி: இணைந்துள்ளது';
        }
        if (/^Backend:\s*offline/i.test(trimmed)) {
            return 'பின்னணி: துண்டிக்கப்பட்டது';
        }
        return null;
    }

    function translateDynamicToEnglish(trimmed) {
        let m;
        if ((m = trimmed.match(/^படி\s+(\d+)\s*\/\s*(\d+)$/))) {
            return `Step ${m[1]} of ${m[2]}`;
        }
        if ((m = trimmed.match(/^(\d+)\s+ஆண்டுகள்$/))) {
            return `${m[1]} Yrs`;
        }
        if (/^பின்னணி:\s*சரிபார்க்கப்படுகிறது/.test(trimmed)) {
            return 'Backend: checking...';
        }
        if (/^பின்னணி:\s*இணைந்துள்ளது/.test(trimmed)) {
            return 'Backend: online';
        }
        if (/^பின்னணி:\s*துண்டிக்கப்பட்டது/.test(trimmed)) {
            return 'Backend: offline';
        }
        return null;
    }

    function translateTextNode(node, lang) {
        if (shouldSkipNode(node)) return;
        const raw = node.nodeValue;
        if (!raw || !raw.trim()) return;

        const lead = raw.match(/^\s*/)[0];
        const trail = raw.match(/\s*$/)[0];
        const trimmedRaw = raw.trim();

        // Only store non-Tamil strings as the original English text
        if (!originalTextMap.has(node) && !TAMIL_CHAR_RE.test(trimmedRaw)) {
            originalTextMap.set(node, raw);
        }

        if (lang === 'en') {
            const orig = originalTextMap.get(node);
            if (orig && !TAMIL_CHAR_RE.test(orig)) {
                if (node.nodeValue !== orig) node.nodeValue = orig;
                return;
            }
            const reverse = EN_DICT[trimmedRaw] || translateDynamicToEnglish(trimmedRaw);
            if (reverse) {
                const nextVal = lead + reverse + trail;
                originalTextMap.set(node, nextVal);
                if (node.nodeValue !== nextVal) node.nodeValue = nextVal;
            }
            return;
        }

        // Switching to Tamil
        const orig = originalTextMap.get(node);
        const sourceText = (orig && !TAMIL_CHAR_RE.test(orig)) ? orig.trim() : trimmedRaw;
        const translated = TA_DICT[sourceText] || translateDynamicToTamil(sourceText);
        if (translated) {
            const origLead = orig ? orig.match(/^\s*/)[0] : lead;
            const origTrail = orig ? orig.match(/\s*$/)[0] : trail;
            const nextVal = origLead + translated + origTrail;
            if (node.nodeValue !== nextVal) node.nodeValue = nextVal;
        }
    }

    function translatePlaceholder(el, lang) {
        if (!el.getAttribute) return;
        const cur = el.getAttribute('placeholder');
        if (!cur) return;

        if (!originalPlaceholderMap.has(el) && !TAMIL_CHAR_RE.test(cur)) {
            originalPlaceholderMap.set(el, cur);
        }

        if (lang === 'en') {
            const orig = originalPlaceholderMap.get(el);
            const nextVal = (orig && !TAMIL_CHAR_RE.test(orig)) ? orig : (EN_PLACEHOLDER_DICT[cur] || cur);
            if (cur !== nextVal) el.setAttribute('placeholder', nextVal);
            return;
        }

        const source = originalPlaceholderMap.get(el) || cur;
        const nextVal = PLACEHOLDER_DICT[source] || source;
        if (cur !== nextVal) el.setAttribute('placeholder', nextVal);
    }

    function translateTree(root, lang) {
        if (!root) return;
        isTranslating = true;
        try {
            const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
            let node;
            while ((node = walker.nextNode())) {
                translateTextNode(node, lang);
            }
            if (root.querySelectorAll) {
                root.querySelectorAll('input[placeholder], textarea[placeholder]').forEach(el => {
                    translatePlaceholder(el, lang);
                });
            }
        } finally {
            isTranslating = false;
        }
    }

    function updateLangButton() {
        const enBtn = document.getElementById('lang-btn-en');
        const taBtn = document.getElementById('lang-btn-ta');
        if (enBtn && taBtn) {
            const isTa = currentLang === 'ta';
            enBtn.style.background = isTa ? 'transparent' : 'var(--secondary)';
            enBtn.style.color = isTa ? '#fff' : '#000';
            taBtn.style.background = isTa ? 'var(--secondary)' : 'transparent';
            taBtn.style.color = isTa ? '#000' : '#fff';
            enBtn.setAttribute('aria-pressed', String(!isTa));
            taBtn.setAttribute('aria-pressed', String(isTa));
        }
    }

    function applyLanguage(lang) {
        currentLang = lang === 'ta' ? 'ta' : 'en';
        localStorage.setItem(STORAGE_KEY, currentLang);
        document.documentElement.lang = currentLang;
        document.title = currentLang === 'ta' ? (TA_DICT['Smart Agri Loan Portal'] || 'Smart Agri Loan Portal') : 'Smart Agri Loan Portal';
        translateTree(document.body, currentLang);
        updateLangButton();
    }

    window.setPortalLanguage = applyLanguage;

    window.toggleLanguage = function () {
        applyLanguage(currentLang === 'en' ? 'ta' : 'en');
    };

    window.getPortalLanguage = function () {
        return currentLang;
    };

    // Always return original English text of an element (used by form payload collectors)
    window.getOriginalLabelText = function (el) {
        if (!el) return '';
        let out = '';
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
        let node;
        while ((node = walker.nextNode())) {
            const stored = originalTextMap.get(node);
            if (stored && !TAMIL_CHAR_RE.test(stored)) {
                out += stored;
            } else {
                const t = node.nodeValue.trim();
                out += EN_DICT[t] || translateDynamicToEnglish(t) || node.nodeValue;
            }
        }
        return out.trim();
    };

    const observer = new MutationObserver(mutations => {
        if (isTranslating || currentLang !== 'ta') return;
        isTranslating = true;
        try {
            for (const m of mutations) {
                if (m.type === 'characterData') {
                    const val = m.target.nodeValue;
                    if (val && val.trim() && !TAMIL_CHAR_RE.test(val)) {
                        originalTextMap.set(m.target, val);
                    }
                    translateTextNode(m.target, 'ta');
                } else if (m.type === 'childList') {
                    m.addedNodes.forEach(node => {
                        if (node.nodeType === Node.TEXT_NODE) {
                            translateTextNode(node, 'ta');
                        } else if (node.nodeType === Node.ELEMENT_NODE) {
                            translateTree(node, 'ta');
                        }
                    });
                }
            }
        } finally {
            isTranslating = false;
        }
    });

    document.addEventListener('DOMContentLoaded', () => {
        updateLangButton();
        if (currentLang === 'ta') {
            applyLanguage('ta');
        }
        observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    });
})();
