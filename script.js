document.addEventListener("DOMContentLoaded", function () {

    /* ======================
       FORM SUMMARY LOGIC
    ====================== */

    const form = document.getElementById("supportForm");
    const overlay = document.getElementById("success-overlay");

    if (form) {
        form.addEventListener("submit", async function (e) {
            e.preventDefault();

            const name = document.getElementById("name").value;
            const age = document.getElementById("age").value;
            const contact = document.getElementById("contact").value;
            const issue = document.getElementById("issue").value;
            const description = document.getElementById("description").value;

            const summary =
                `👤 Patient: ${name}, Age ${age}
📋 Issue: ${issue}
📞 Contact: ${contact}
📝 Details: "${description}"`;

            document.getElementById("summary").textContent = summary;

            /* ---------- SAVE REPORT (MongoDB) ---------- */
            try {
                await fetch("/api/reports", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        text: summary,
                        time: new Date().toLocaleString()
                    })
                });
            } catch (err) {
                console.error("Failed to save report:", err);
            }
            renderReports();

            /* ---------- SHOW SUCCESS POPUP ---------- */
            overlay.style.display = "flex";

            /* ---------- AUTO CLOSE + RESET ---------- */
            setTimeout(() => {
                overlay.style.display = "none";
                form.reset();
            }, 2500);
        });
    }

    /* ======================
       CHATBOT TOGGLE LOGIC
    ====================== */

    const toggle = document.getElementById("chatbot-toggle");
    const popup = document.getElementById("chatbot-popup");
    const closeBtn = document.getElementById("close-chat");

    if (toggle && popup && closeBtn) {
        toggle.addEventListener("click", () => {
            popup.style.display = "flex";
            popup.style.animation = "slideUpIn 0.3s cubic-bezier(0.34,1.56,0.64,1) both";
            document.getElementById("userInput").focus();
        });

        closeBtn.addEventListener("click", () => {
            popup.style.display = "none";
        });
    }

    /* ======================
       ENTER TO SEND
    ====================== */
    const inputEl = document.getElementById("userInput");
    if (inputEl) {
        inputEl.addEventListener("keydown", function (e) {
            if (e.key === "Enter") {
                e.preventDefault();
                sendMessage();
            }
        });
    }

    /* ======================
       CHATBOT MESSAGE LOGIC
    ====================== */

    window.sendMessage = function () {
        const input = document.getElementById("userInput");
        if (!input) return;

        const text = input.value.trim();
        if (!text) return;

        addMessage(text, "user");
        input.value = "";

        // Show typing indicator
        const typingId = showTyping();
        setTimeout(() => {
            removeTyping(typingId);
            botReply(text);
        }, 800);
    };

    function showTyping() {
        const chatBox = document.getElementById("chatBox");
        const id = "typing-" + Date.now();
        const div = document.createElement("div");
        div.className = "message bot";
        div.id = id;
        div.innerHTML = `
            <div class="msg-avatar">🤖</div>
            <div class="bubble" style="padding:0">
                <div class="typing-dots">
                    <span></span><span></span><span></span>
                </div>
            </div>`;
        chatBox.appendChild(div);
        chatBox.scrollTop = chatBox.scrollHeight;
        return id;
    }

    function removeTyping(id) {
        const el = document.getElementById(id);
        if (el) el.remove();
    }

    async function renderReports() {
        const list = document.getElementById("recentReports");
        if (!list) return;

        let reports = [];
        try {
            const res = await fetch("/api/reports");
            reports = await res.json();
        } catch (err) {
            console.error("Failed to load reports:", err);
        }

        list.innerHTML = "";

        if (!Array.isArray(reports) || reports.length === 0) {
            const li = document.createElement("li");
            li.style.cssText = "color:#94a3b8;font-size:13px;padding:10px 0;border:none";
            li.textContent = "No reports yet. Submit a request to get started.";
            list.appendChild(li);
            return;
        }

        reports.forEach(report => {
            const li = document.createElement("li");
            const lines = report.text.split('\n');
            const preview = lines.slice(0, 2).join(' · ');
            li.innerHTML = `<strong style="color:#475569;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.04em">${report.time}</strong><br>${preview.substring(0, 80)}…`;
            list.appendChild(li);
        });
    }

    /* Load reports on page load */
    renderReports();

    /* ======================
       CLEAR REPORTS BUTTON
    ====================== */
    const clearBtn = document.getElementById("clearReportsBtn");
    if (clearBtn) {
        clearBtn.addEventListener("click", async () => {
            try {
                await fetch("/api/reports", { method: "DELETE" });
            } catch (err) {
                console.error("Failed to clear reports:", err);
            }
            renderReports();

            // Brief visual feedback
            clearBtn.textContent = "✔ Cleared";
            clearBtn.style.background = "#dcfce7";
            clearBtn.style.color = "#16a34a";
            clearBtn.style.borderColor = "#86efac";
            setTimeout(() => {
                clearBtn.textContent = "🗑 Clear";
                clearBtn.style.background = "";
                clearBtn.style.color = "";
                clearBtn.style.borderColor = "";
            }, 1800);
        });
    }

    function addMessage(text, type) {
        const chatBox = document.getElementById("chatBox");
        if (!chatBox) return;

        const msg = document.createElement("div");
        msg.className = `message ${type}`;

        if (type === "bot") {
            msg.innerHTML = `<div class="msg-avatar">🤖</div><div class="bubble">${text.replace(/\n/g, '<br>')}</div>`;
        } else {
            msg.innerHTML = `<div class="bubble">${escapeHtml(text)}</div>`;
        }

        chatBox.appendChild(msg);
        chatBox.scrollTop = chatBox.scrollHeight;
    }

    function escapeHtml(str) {
        return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }

    /* ======================
       MEDICAL KNOWLEDGE BASE
       Each rule: { keywords[], reply, intent }
       The engine picks the rule with the most keyword hits.
    ====================== */

    const MEDICAL_KB = [

        /* ---- GREETINGS ---- */
        {
            intent: "greeting",
            keywords: ["hi", "hello", "hey", "hii", "hlo", "greetings", "good morning", "good afternoon", "good evening", "howdy", "sup"],
            reply: "Hello! 👋 I'm CareBot, your healthcare support assistant.\n\nI can help you with symptoms, conditions, mental health, medicines, and more.\n\nWhat's troubling you today?"
        },

        /* ---- FAREWELLS ---- */
        {
            intent: "farewell",
            keywords: ["bye", "goodbye", "see you", "take care", "exit", "quit", "done", "that's all", "thanks bye"],
            reply: "Take care! 💚 Remember, you can always come back if you need help.\n\nStay healthy!"
        },

        /* ---- THANKS ---- */
        {
            intent: "thanks",
            keywords: ["thank", "thanks", "thank you", "thx", "ty", "helpful", "great", "perfect", "awesome", "wonderful"],
            reply: "You're welcome! 😊 Happy to help.\n\nFeel free to ask anything else — I'm here 24/7."
        },

        /* ===== VITAL SIGNS & COMMON SYMPTOMS ===== */

        /* FEVER */
        {
            intent: "fever",
            keywords: ["fever", "high temperature", "temperature", "pyrexia", "febrile", "sweating", "chills", "shivering", "hot body", "body heat", "paracetamol", "calpol", "thermometer"],
            reply: "🌡️ **Fever Guidance**\n\nA fever (temperature above 38°C / 100.4°F) is your body fighting an infection.\n\n**Immediate steps:**\n• Rest and stay hydrated — drink water, ORS, or coconut water\n• Paracetamol (500mg) can help reduce fever (not for children without doctor advice)\n• Use a cool, damp cloth on the forehead\n• Wear light, breathable clothing\n\n**See a doctor if:**\n• Temperature is above 103°F (39.4°C)\n• Fever lasts more than 3 days\n• Accompanied by rash, stiff neck, or difficulty breathing\n\n⚠️ For high fever with severe symptoms, use the form and select **Emergency**."
        },

        /* COUGH */
        {
            intent: "cough",
            keywords: ["cough", "coughing", "dry cough", "wet cough", "whooping", "phlegm", "mucus", "sputum", "throat", "cold", "sore throat", "runny nose", "sneezing", "flu", "congestion", "blocked nose"],
            reply: "🤧 **Cough & Cold Guidance**\n\nCoughs are usually caused by infections, allergies, or irritation.\n\n**Home remedies:**\n• Warm water with honey and ginger\n• Steam inhalation\n• Gargle with warm salt water for sore throat\n• Stay hydrated\n\n**Types:**\n• Dry cough → antihistamines or lozenges may help\n• Wet cough → steam inhalation, expectorants\n\n**See a doctor if:**\n• Cough lasts more than 2–3 weeks\n• Blood in sputum\n• Accompanied by high fever or difficulty breathing\n• Wheezing or chest pain\n\n💊 For medicine support, submit the form and select **Medicine Support**."
        },

        /* BREATHING */
        {
            intent: "breathing",
            keywords: ["breathless", "breathing", "shortness of breath", "can't breathe", "difficulty breathing", "wheezing", "asthma", "inhaler", "chest tight", "suffocating", "oxygen", "dyspnea", "panting"],
            reply: "🫁 **Breathing Difficulty — Important!**\n\nBreathing difficulty can range from mild to life-threatening.\n\n**If severe — act immediately:**\n• Call emergency services (112) right away\n• Help the person sit upright\n• Loosen tight clothing\n• Use prescribed inhaler if available (asthma)\n\n**Mild breathlessness:**\n• Rest and avoid exertion\n• Pursed-lip breathing can help\n• Stay in a well-ventilated area\n\n⚠️ **Do not ignore breathing issues.** Please submit the form and select **Emergency** immediately if this is severe."
        },

        /* CHEST PAIN */
        {
            intent: "chest_pain",
            keywords: ["chest pain", "chest ache", "heart pain", "heart attack", "cardiac", "palpitation", "heartbeat", "rapid heart", "irregular heart", "angina", "left arm pain", "jaw pain", "heart burn", "chest pressure"],
            reply: "❤️ **Chest Pain — Seek Help Immediately!**\n\nChest pain can signal a serious cardiac event.\n\n**Warning signs of a heart attack:**\n• Pressure or squeezing in the chest\n• Pain spreading to left arm, jaw, or back\n• Nausea, sweating, or dizziness\n• Shortness of breath\n\n**Do this NOW:**\n• Call 112 or go to the nearest emergency room\n• Chew an aspirin (if not allergic) while waiting\n• Do NOT drive yourself — call for help\n\n⚠️ Please submit the form and select **Emergency** immediately. This could be life-threatening!"
        },

        /* HEADACHE */
        {
            intent: "headache",
            keywords: ["headache", "head pain", "migraine", "head ache", "tension headache", "throbbing", "cluster headache", "head throbbing", "head pressure", "forehead pain", "temple pain", "head hurts", "head is heavy"],
            reply: "🧠 **Headache Guidance**\n\n**Common types:**\n• Tension headache — stress, poor posture\n• Migraine — throbbing, one side, light sensitivity\n• Cluster headache — severe, around the eye\n\n**Relief tips:**\n• Rest in a dark, quiet room\n• Apply a cold or warm compress\n• Stay hydrated — dehydration is a top trigger\n• Paracetamol or ibuprofen (as directed)\n• For migraine: lie down, avoid screens\n\n**See a doctor if:**\n• Sudden, severe 'thunderclap' headache\n• Headache with fever and stiff neck (may indicate meningitis)\n• After a head injury\n• Persistent headaches not responding to medicine\n\nSubmit the form with your details if you need medical help."
        },

        /* STOMACH / DIGESTION */
        {
            intent: "stomach",
            keywords: ["stomach", "stomach ache", "stomach pain", "abdomen", "abdominal", "nausea", "vomiting", "vomit", "diarrhea", "diarrhoea", "loose motion", "constipation", "indigestion", "acidity", "acid reflux", "gas", "bloating", "bowel", "gut", "food poison", "food poisoning", "cramps", "ulcer", "gastric", "heartburn"],
            reply: "🫀 **Stomach & Digestive Issues**\n\n**Common causes:**\nFood poisoning, indigestion, gastritis, IBS, viral infection.\n\n**For nausea/vomiting:**\n• Sip clear fluids (ORS, water, ginger tea)\n• Avoid solid food for a few hours\n• Eat bland food (BRAT diet: Banana, Rice, Apple, Toast)\n\n**For diarrhea:**\n• ORS (Oral Rehydration Solution) is key\n• Avoid dairy, oily, spicy food\n• Probiotics can help restore gut flora\n\n**For acidity/heartburn:**\n• Antacids provide quick relief\n• Avoid spicy, oily food and caffeine\n• Don't lie down right after meals\n\n**See a doctor if:**\n• Blood in stool or vomit\n• Severe abdominal pain\n• Symptoms last more than 2 days\n• Signs of dehydration (dry mouth, no urine)"
        },

        /* DIABETES */
        {
            intent: "diabetes",
            keywords: ["diabetes", "diabetic", "blood sugar", "glucose", "insulin", "type 1", "type 2", "hyperglycemia", "hypoglycemia", "low sugar", "high sugar", "sweet urine", "frequent urination", "thirsty", "metformin", "sugar level", "a1c", "hba1c"],
            reply: "🩸 **Diabetes Guidance**\n\n**Types:**\n• Type 1 — Insulin-dependent, usually starts young\n• Type 2 — Lifestyle-related, most common\n• Gestational — during pregnancy\n\n**Managing blood sugar:**\n• Follow your prescribed medication schedule\n• Monitor blood glucose regularly\n• Eat balanced meals (low GI foods)\n• Exercise regularly (30 min/day)\n• Avoid sugary drinks and processed food\n\n**Warning signs:**\n• High sugar: extreme thirst, frequent urination, fatigue, blurry vision\n• Low sugar: shaking, sweating, confusion, dizziness — eat glucose/sugar immediately\n\n🔴 **If blood sugar is dangerously high or low, go to emergency immediately.**\n\nFor ongoing medical support, submit the form and select **Medical Help**."
        },

        /* BLOOD PRESSURE */
        {
            intent: "blood_pressure",
            keywords: ["blood pressure", "bp", "hypertension", "hypotension", "high bp", "low bp", "hypertensive", "dizziness", "lightheaded", "fainting", "systolic", "diastolic", "pressure reading", "bp machine", "amlodipine", "atenolol"],
            reply: "💉 **Blood Pressure Guidance**\n\n**Normal BP:** 120/80 mmHg\n\n**High BP (Hypertension):**\n• Often symptomless — that's why it's the 'silent killer'\n• Symptoms: severe headache, nosebleed, blurred vision\n• Reduce salt intake, exercise, avoid alcohol and smoking\n• Take prescribed medication regularly — don't skip it!\n\n**Low BP (Hypotension):**\n• Symptoms: dizziness, fainting, fatigue, cold skin\n• Increase fluid and salt intake slightly\n• Stand up slowly to avoid sudden drops\n\n⚠️ **If BP is extremely high (180/120+) with symptoms — Emergency!**\n\nFor consistent BP issues, submit the form and select **Medical Help**."
        },

        /* JOINT/MUSCLE PAIN */
        {
            intent: "joint_pain",
            keywords: ["joint pain", "knee pain", "back pain", "back ache", "backache", "muscle pain", "arthritis", "rheumatoid", "gout", "swollen joint", "stiff", "sprain", "fracture", "bone", "hip pain", "shoulder pain", "neck pain", "spine", "sciatica", "cramp", "muscle ache", "body ache", "body pain", "fibromyalgia"],
            reply: "🦴 **Joint & Muscle Pain Guidance**\n\n**For minor pain/sprains (RICE method):**\n• 🧊 Rest — avoid using the injured area\n• 🧊 Ice — apply ice pack for 15–20 min every hour\n• 🩹 Compression — wrap with a bandage\n• ⬆️ Elevation — keep the area raised\n\n**For arthritis:**\n• Gentle exercise (swimming, walking)\n• Hot/cold therapy\n• Anti-inflammatory medication as prescribed\n\n**For back pain:**\n• Maintain good posture\n• Avoid heavy lifting\n• Core strengthening exercises help\n\n**See a doctor if:**\n• Severe swelling or deformity → possible fracture\n• Pain worsening over time\n• Numbness or tingling in limbs\n\nFor persistent issues, submit a **Medical Help** request."
        },

        /* SKIN ISSUES */
        {
            intent: "skin",
            keywords: ["rash", "skin", "itching", "itch", "allergy", "hives", "eczema", "psoriasis", "acne", "pimple", "wound", "cut", "burn", "blister", "infection", "red spots", "swelling", "dermatitis", "dry skin", "scabies", "fungal", "ringworm", "jaundice", "yellow skin", "bruise"],
            reply: "🩹 **Skin Condition Guidance**\n\n**Rashes & Allergies:**\n• Avoid the trigger (food, pollen, chemicals)\n• Antihistamines (e.g., cetirizine) for itching\n• Apply calamine lotion or hydrocortisone cream\n\n**Cuts & Wounds:**\n• Clean with clean water and antiseptic\n• Apply sterile bandage\n• Watch for signs of infection (redness, pus, warmth)\n\n**Burns:**\n• Cool with running cold water for 10–20 min\n• Do NOT use ice, butter, or toothpaste\n• Cover with sterile dressing\n\n**Fungal Infections:**\n• Keep area clean and dry\n• Antifungal cream (e.g., clotrimazole)\n\n**See a doctor if:**\n• Rash spreads rapidly or covers large area\n• Signs of severe allergic reaction (swelling of face/lips)\n• Deep or large wounds\n• Yellow skin (jaundice) — see doctor immediately"
        },

        /* EYE ISSUES */
        {
            intent: "eye",
            keywords: ["eye", "eyes", "vision", "blurry", "eye pain", "red eye", "pink eye", "conjunctivitis", "watery eye", "eye discharge", "itchy eyes", "stye", "eyelid", "cataract", "glaucoma", "spectacles", "glasses", "blind", "sight"],
            reply: "👁️ **Eye Health Guidance**\n\n**Red/Pink Eye (Conjunctivitis):**\n• Common and contagious\n• Rinse eye with clean water\n• Avoid touching eyes — wash hands frequently\n• Antibiotic or antihistamine drops as prescribed\n\n**Eye Pain:**\n• Mostly caused by strain, infection, or injury\n• If due to screen — follow the 20-20-20 rule (every 20 min, look 20 feet away for 20 sec)\n\n**Blurry Vision:**\n• Could indicate need for glasses, or high BP/diabetes\n• Get an eye check done\n\n**See a doctor immediately if:**\n• Sudden loss of vision\n• Eye injury or chemical exposure\n• Severe eye pain with headache\n• Floating spots or flashes of light"
        },

        /* EAR ISSUES */
        {
            intent: "ear",
            keywords: ["ear", "ears", "ear pain", "earache", "ear infection", "hearing", "hard of hearing", "ringing", "tinnitus", "ear discharge", "ear wax", "deaf"],
            reply: "👂 **Ear Health Guidance**\n\n**Ear Pain / Infection:**\n• Common in children and swimmers\n• Warm compress on the ear can ease pain\n• Avoid inserting objects in the ear\n• Antibiotic ear drops may be needed — see a doctor\n\n**Earwax Buildup:**\n• Use ear drops to soften wax\n• Do NOT use cotton swabs — they push wax deeper\n• Medical ear irrigation can help\n\n**Tinnitus (Ringing):**\n• Avoid loud noise exposure\n• Reduce caffeine and stress\n• See a doctor if persistent\n\n**See a doctor if:**\n• Discharge from ear or fever\n• Sudden loss of hearing\n• Severe pain or dizziness"
        },

        /* SLEEP */
        {
            intent: "sleep",
            keywords: ["sleep", "insomnia", "can't sleep", "sleepless", "sleep problem", "tired", "fatigue", "exhausted", "drowsy", "oversleeping", "nightmare", "snoring", "sleep apnea", "rest"],
            reply: "😴 **Sleep Health Guidance**\n\n**Tips for better sleep:**\n• Maintain a consistent sleep schedule\n• Avoid screens 1 hour before bed\n• Keep bedroom cool and dark\n• Avoid caffeine after 3 PM\n• Limit alcohol\n• Short naps (20 min) are okay during the day\n\n**For insomnia:**\n• Try relaxation techniques (deep breathing, meditation)\n• Progressive muscle relaxation\n• Melatonin supplements (low dose) can help short-term\n\n**See a doctor if:**\n• You're consistently getting less than 5 hours/night\n• Snoring with pauses in breathing (sleep apnea)\n• Extreme daytime fatigue despite enough sleep\n\nPoor sleep is linked to heart disease, diabetes, and depression — take it seriously!"
        },

        /* MENTAL HEALTH — STRESS */
        {
            intent: "mental_stress",
            keywords: ["stress", "stressed", "overwhelmed", "burnout", "pressure", "tense", "worried", "worrying", "restless", "panic attack", "panic", "nervous", "nervousness", "overthinking", "can't focus", "concentration", "anxious", "anxiety", "fear", "phobia"],
            reply: "🧘 **Stress & Anxiety Support**\n\nIt's okay to feel stressed — you're not alone. Here are things that help:\n\n**Immediate relief:**\n• Deep breathing: inhale for 4 sec, hold 4 sec, exhale 6 sec\n• Go for a 10-minute walk\n• Call someone you trust\n• Splash cold water on your face\n\n**Long-term strategies:**\n• Regular exercise reduces anxiety hormones\n• Journaling helps process thoughts\n• Meditation apps (Headspace, Calm)\n• Limit news and social media\n• Good sleep is crucial\n\n**When to seek help:**\n• Anxiety interfering with daily life\n• Panic attacks (chest tightening, heart racing)\n• Existing for more than 2 weeks\n\n💙 You can select **Mental Health** in the form and our team will connect you with a counsellor."
        },

        /* MENTAL HEALTH — DEPRESSION */
        {
            intent: "mental_depression",
            keywords: ["depression", "depressed", "sad", "unhappy", "hopeless", "worthless", "empty", "numb", "lost interest", "no motivation", "crying", "suicidal", "want to die", "self harm", "end my life", "lonely", "isolated", "grief", "mourning", "loss"],
            reply: "💙 **Depression & Emotional Support**\n\nWhat you're feeling is real, and it matters. You're not alone, and help is available.\n\n**Signs of depression:**\n• Persistent sadness or emptiness\n• Loss of interest in things you enjoyed\n• Changes in sleep or appetite\n• Feeling worthless or hopeless\n• Trouble concentrating\n\n**What helps:**\n• Talk to someone you trust\n• Professional counselling or therapy\n• Regular light exercise (even walking helps)\n• Small daily goals — one step at a time\n\n🆘 **If you're having thoughts of suicide or self-harm:**\nPlease call iCall: 9152987821 or Vandrevala Foundation: 1860-2662-345 (24/7)\n\n💙 Please submit the form and select **Mental Health** — our counsellors are here to help."
        },

        /* PREGNANCY */
        {
            intent: "pregnancy",
            keywords: ["pregnant", "pregnancy", "maternity", "prenatal", "antenatal", "trimester", "contractions", "labour", "labor", "delivery", "miscarriage", "morning sickness", "fetal", "foetal", "ultrasound", "gynecologist", "obstetrician", "baby movement", "prenatal vitamins", "folic acid"],
            reply: "🤰 **Pregnancy & Maternity Support**\n\n**General guidance:**\n• Regular prenatal check-ups are essential\n• Take folic acid supplements as prescribed\n• Maintain a balanced, nutritious diet\n• Avoid alcohol, smoking, and raw/undercooked food\n• Stay hydrated and get adequate rest\n\n**Common concerns:**\n• Morning sickness → eat small frequent meals, ginger helps\n• Back pain → gentle stretching, proper posture\n• Swelling → elevate feet, reduce sodium intake\n\n**Go to emergency immediately if:**\n• Heavy vaginal bleeding\n• Severe abdominal pain\n• No fetal movement for extended periods\n• Signs of preeclampsia (severe headache, vision changes, sudden swelling)\n\nSubmit the form and select **Medical Help** for maternal care support."
        },

        /* CHILD HEALTH / PEDIATRICS */
        {
            intent: "child_health",
            keywords: ["child", "children", "baby", "infant", "toddler", "newborn", "kid", "pediatric", "paediatric", "vaccination", "vaccine", "immunization", "growth", "development", "teething", "diaper", "breast feed", "breastfeeding", "formula", "colic", "fever baby", "child sick"],
            reply: "👶 **Child Health Guidance**\n\n**Vaccinations are crucial:**\n• Follow the national immunization schedule\n• BCG, DPT, Polio, MMR, Hepatitis B — key vaccines\n\n**Common childhood illnesses:**\n• Fever → Paracetamol syrup (correct dose by weight), lots of fluids\n• Diarrhea → ORS, bland diet\n• Cough/cold → warm fluids, steam, honey (only for 1+ yr)\n• Colic → gentle tummy massage, burp after feeds\n\n**Red flags — see doctor immediately:**\n• High fever in infant under 3 months\n• Difficulty breathing or bluish lips\n• Refusing feeds for extended time\n• Seizures or unconsciousness\n• Persistent diarrhea/vomiting\n\n🍼 For child health requests, submit the form with the child's details and select **Medical Help**."
        },

        /* NUTRITION / DIET */
        {
            intent: "nutrition",
            keywords: ["diet", "nutrition", "food", "eating", "weight", "obese", "obesity", "overweight", "underweight", "bmi", "calories", "vitamin", "deficiency", "iron", "anaemia", "anemia", "calcium", "protein", "supplement", "healthy diet", "junk food", "water intake", "hydration", "dehydration"],
            reply: "🥗 **Nutrition & Diet Guidance**\n\n**Balanced diet essentials:**\n• 50% carbohydrates (whole grains, rice, roti)\n• 25% protein (dal, eggs, chicken, paneer)\n• 25% vegetables & fruits\n• 2–3 litres of water daily\n\n**Common deficiencies:**\n• Iron deficiency → fatigue, pale skin → eat spinach, lentils, meat\n• Calcium → weak bones → milk, yogurt, tofu, ragi\n• Vitamin D → bone and immune health → sunlight exposure, eggs\n• Vitamin B12 → nerve health → eggs, dairy, supplements\n\n**Weight management:**\n• Avoid crash diets\n• Exercise + mindful eating\n• Consult a dietitian for a personalised plan\n\nFor serious deficiency or weight concerns, submit a **Medical Help** request."
        },

        /* FIRST AID */
        {
            intent: "first_aid",
            keywords: ["first aid", "snake bite", "snake", "insect bite", "bee sting", "bite", "sting", "choking", "heimlich", "drowning", "electric shock", "fracture", "broken bone", "faint", "unconscious", "fainted", "passed out", "seizure", "epilepsy", "stroke", "cpr"],
            reply: "🚑 **First Aid Guidance**\n\n**Choking:**\n• Perform Heimlich manoeuvre — firm upward thrusts below ribcage\n\n**Snake bite:**\n• Keep calm, immobilize the bitten limb\n• Do NOT suck the venom or cut the wound\n• Go to hospital immediately\n\n**Seizure:**\n• Do NOT restrain the person\n• Clear the area, place something soft under head\n• Turn on their side after the seizure stops\n\n**Stroke (FAST):**\n• Face drooping • Arm weakness • Speech difficulty • Time to call 112\n\n**CPR (for unresponsive adults):**\n• 30 chest compressions (hard & fast) + 2 rescue breaths\n• Continue until help arrives\n\n**Burn:**\n• Cool water for 10–20 min — do NOT use ice or butter\n\n⚠️ For any serious emergency, call 112 immediately and submit the form selecting **Emergency**."
        },

        /* MEDICINE / DOSAGE */
        {
            intent: "medicine_query",
            keywords: ["paracetamol", "ibuprofen", "aspirin", "antibiotic", "dose", "dosage", "side effect", "overdose", "tablet", "capsule", "syrup", "injection", "ointment", "cream", "gel", "medicine", "drug", "cetirizine", "antacid", "omeprazole", "metformin", "insulin", "amlodipine", "azithromycin", "amoxicillin", "cough syrup", "allergy tablet", "pain killer", "painkiller"],
            reply: "💊 **Medicine Query**\n\n⚠️ **Important:** I can provide general information, but always follow your doctor's prescription for exact dosage.\n\n**Common medicines overview:**\n• **Paracetamol** — fever & mild pain; max 4g/day for adults; avoid in liver disease\n• **Ibuprofen** — pain & inflammation; take with food; avoid if kidney/stomach issues\n• **Cetirizine** — allergies & runny nose; may cause drowsiness\n• **Antacids** — acidity relief; take after meals\n• **Azithromycin** — antibiotic; complete the full course even if feeling better\n• **ORS** — dehydration; mix one packet in 1 litre of clean water\n\n**Never:**\n• Take someone else's prescription\n• Stop antibiotics early\n• Self-medicate for children without guidance\n\nFor medicine support, submit the form and select **Medicine Support**."
        },

        /* HOSPITAL / SUBMIT FORM */
        {
            intent: "hospital",
            keywords: ["hospital", "doctor", "clinic", "appointment", "submit", "form", "request", "help", "support", "nearest", "specialist", "refer", "referral"],
            reply: "🏥 **Getting Medical Support**\n\nTo connect you with our healthcare team:\n\n1. Fill out the **Patient Support Form** on this page\n2. Enter your name, age, contact number\n3. Select the appropriate **Issue Type**\n4. Describe your condition in detail\n5. Click **Submit Request**\n\nOur team will review your request and get in touch with you shortly.\n\n📞 **Emergency Helpline:** 112\n📞 **NGO Support:** 1800-XXX-XXXX (Toll Free)"
        },

        /* CONTACT */
        {
            intent: "contact",
            keywords: ["contact", "ngo", "helpline", "phone", "call", "number", "reach", "address", "email", "whatsapp"],
            reply: "📞 **Contact & Helplines**\n\n• 🆘 Emergency: **112** (Police/Ambulance/Fire)\n• 🏥 Medical Helpline: **104** (State health helpline)\n• 💙 Mental Health: **iCall — 9152987821**\n• 💙 Vandrevala Foundation: **1860-2662-345** (24/7)\n• 👶 Child Helpline: **1098**\n• 👩 Women Helpline: **181**\n\nFor NGO assistance, submit the form and our team will contact you directly."
        }
    ];

    /* ======================
       INTENT ENGINE
       Scores each KB rule by counting keyword matches
    ====================== */
    let lastIntent = null;

    function detectIntent(t) {
        let bestRule = null;
        let bestScore = 0;

        MEDICAL_KB.forEach(rule => {
            let score = 0;
            rule.keywords.forEach(kw => {
                if (t.includes(kw)) score++;
            });
            if (score > bestScore) {
                bestScore = score;
                bestRule = rule;
            }
        });

        // Require at least 1 keyword match
        return bestScore > 0 ? bestRule : null;
    }

    function botReply(text) {
        const t = text.toLowerCase().trim();

        const matched = detectIntent(t);

        if (matched) {
            lastIntent = matched.intent;
            addMessage(matched.reply, "bot");
            return;
        }

        // Context-aware follow-up
        if (lastIntent === "fever") {
            addMessage("Are you also experiencing cough, headache, or body pain along with the fever? That would help narrow down the cause.", "bot");
            return;
        }
        if (lastIntent === "chest_pain") {
            addMessage("Is the chest pain sharp, dull, or pressure-like? Does it spread to your arm or jaw? Please describe your symptoms — this could be urgent.", "bot");
            return;
        }
        if (lastIntent === "mental_stress" || lastIntent === "mental_depression") {
            addMessage("I'm here to listen. Would you like tips for coping, information about counselling, or would you like to submit a Mental Health support request?", "bot");
            return;
        }
        if (lastIntent === "medicine_query") {
            addMessage("Which specific medicine are you asking about? I can provide dosage guidelines or help you request medicine support through our form.", "bot");
            return;
        }

        // Fallback with suggestions
        addMessage(
            "I'm not sure I understood that fully. 🤔\n\n" +
            "Here are things I can help with:\n" +
            "• Symptoms: fever, cough, chest pain, headache, stomach ache\n" +
            "• Conditions: diabetes, blood pressure, arthritis\n" +
            "• Mental health: stress, anxiety, depression\n" +
            "• First aid & emergencies\n" +
            "• Medicines & dosage\n" +
            "• Contacting health services\n\n" +
            "Try asking something like: \"I have a fever\" or \"I feel anxious\"",
            "bot"
        );
    }

});
