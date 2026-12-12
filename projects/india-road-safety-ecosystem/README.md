# Integrated Road Safety & Intelligent Traffic Management Ecosystem

**Working name:** Surakshit Sadak  
**Target context:** Indian urban roads, state highways and National Highways  
**Status:** Architecture and MVP plan  
**Primary principle:** Prevent crashes, detect hazards early, shorten emergency response, and keep human authorities in control of enforcement and public infrastructure.

## 1. Problem and product vision

India's road-safety problem is multi-causal: speed, lane indiscipline, unsafe riding, distraction, road defects, mixed traffic, weather, and delayed emergency response all interact. The Rajya Sabha answer of 11 March 2026 reports **487,707 road accidents and 177,175 fatalities in 2024**. The ecosystem therefore combines prevention, detection, response, and evidence-based road engineering instead of treating CCTV challans as the whole solution.

The product is a modular platform with five connected modules:

1. **Roadside vision and road-condition intelligence** — CCTV-based violation candidates, ANPR evidence packages, pothole/hazard reports, and repair workflow.
2. **Vehicle safety** — driver monitoring, fatigue/distraction alerts, and a carefully engineered breath-alcohol starter interlock option.
3. **Affordable warning-only ADAS** — forward-collision and blind-spot warnings for older vehicles and fleets, tuned for heterogeneous Indian traffic.
4. **Road-risk intelligence** — candidate blackspot and time-window prediction using crash, traffic, road, and weather data.
5. **Emergency response** — crash/SOS detection, incident verification and dispatch support, plus authorised ambulance signal priority.

The modules share a common event model, device identity, location reference, offline queue, cloud API, and role-based dashboards.

## 2. End-to-end architecture

```mermaid
flowchart TB
  subgraph FIELD["Field / Vehicle Edge"]
    CCTV["Existing CCTV / NVR (RTSP / ONVIF)"]
    ROAD["Roadside edge AI node"]
    PHONE["Smartphone / dashcam
camera + GPS + IMU"]
    VEH["Vehicle safety node
DMS + IMU + GNSS + optional breath sensor"]
    ADAS["Retrofit ADAS
front camera + optional corner radar"]
    SIGNAL["Existing traffic signal controller / ATCS"]
    AMB["Ambulance GNSS / dispatch console"]
    CCTV --> ROAD
    PHONE --> ROAD
    VEH --> ROAD
    ADAS --> ROAD
  end
  subgraph PLATFORM["Shared platform"]
    GATE["Device gateway
MQTT/TLS + REST"]
    QUEUE["Event broker / offline sync"]
    API["FastAPI services
identity • rules • workflow"]
    DB[("PostgreSQL + PostGIS
TimescaleDB")]
    OBJ[("Evidence object storage")]
    ML["Analytics / model registry
MLflow + batch jobs"]
    MAP["Map / risk engine"]
    GATE --> QUEUE --> API
    API --> DB
    API --> OBJ
    DB --> ML --> MAP
  end
  subgraph CONTROL["Authorised operations"]
    POLICE["Traffic police review console"]
    ROADTEAM["Municipal / NHAI maintenance console"]
    DISPATCH["State ERSS-112 / ambulance dispatch"]
    ATCS["Authorised traffic control centre"]
    POLICE --> API
    ROADTEAM --> API
    DISPATCH --> API
    ATCS --> API
  end
  ROAD --> GATE
  VEH --> GATE
  ADAS --> GATE
  AMB --> GATE
  API --> POLICE
  API --> ROADTEAM
  API --> DISPATCH
  MAP --> ATCS
  ATCS --> SIGNAL
```

The production design is **edge-first**: immediate driver alarms, collision warnings, and crash-event buffering work locally. The cloud aggregates events, manages evidence, runs analytics, and coordinates authorised agencies. Loss of internet must not disable local warnings or delete queued incidents.

## 3. Five modules at a glance

| Module | Local processing | Cloud / dashboard output | Safety boundary |
|---|---|---|---|
| AI traffic + road monitoring | Detection, tracking, lane geometry, pothole candidate detection | Reviewed violation cases, map pins, repair tickets | AI creates a candidate; authorised officer approves a challan |
| DMS + sobriety | Eye/head-state estimation, audio-visual alert, breath-sample check | Fleet health and tamper/calibration logs | No engine cut-off while moving; MQ-3 is not a legal breathalyser |
| Retrofit ADAS | Object/risk estimation and warning | Fleet diagnostics and model updates | Warning-only MVP; no automatic steering or braking |
| Predictive risk | Optional edge aggregation | Candidate hotspots, risky hours, deployment suggestions | Prediction does not itself declare an official blackspot |
| Emergency + green corridor | Crash-event detection, cancel/confirm flow, GNSS buffering | Dispatch incident, ambulance route, signal-priority request | ERSS and live signal control require authorised integration |

## 4. Recommended first MVP

Do **not** build all five production modules at once. A credible hackathon prototype should demonstrate the common platform and four end-to-end journeys:

- **Roadside AI:** run detection on recorded CCTV/dashcam clips; identify helmetless riding, triple riding, wrong-way movement and vehicle tracks. Show evidence review, not real challan issuance.
- **Pothole reporting:** capture a photo + GPS + phone IMU; cluster repeat reports and create a municipal-style repair ticket.
- **Crash/SOS node:** ESP32 + IMU + GNSS, with a buzzer/cancel button and a test SMS/API receiver. Test on a bench or controlled test rig, never by crashing a vehicle.
- **Operations dashboard:** show live events, map pins, evidence links, device health and risk heatmap.
- **Simulated integrations:** use SUMO or a mock signal controller for ambulance priority; use a mock eChallan adapter until written authorisation and API credentials exist.

DMS can be added with a USB/IR camera and local warning. Alcohol interlock and actual public-signal control should remain later, safety-reviewed workstreams.

## 5. Project documents

- [System architecture, module design, edge/cloud strategy and safety controls](./ARCHITECTURE.md)
- [AI models, embedded hardware, software stack and planning-level BOM](./TECH_STACK_AND_BOM.md)
- [MVP phases, build schedule, acceptance metrics and API contract](./MVP_ROADMAP_AND_API.md)

## 6. Non-negotiable design rules

- No autonomous legal enforcement: store an evidence package and require authorised human review before eChallan submission.
- No direct connection from an ESP32 or prototype relay to a public traffic signal.
- No engine shutdown while a vehicle is moving. A production interlock may only inhibit the next start under a certified, reviewed design.
- No automatic braking or steering in the first-generation retrofit ADAS.
- Never use an uncalibrated MQ-3 module to make a real intoxication decision.
- Keep raw video local by default; transmit event clips only when justified and authorised.
- Label predictions as **risk candidates**, not official blackspots.
- Maintain signed device identity, event timestamps, audit history, retention limits and role-based access.

## 7. India-specific integration constraints

- MoRTH's National Transport Repository includes Vahan, Sarathi, eChallan, eDAR and FASTag data. Its 20 August 2025 data-sharing policy defines approval, API security, data-use and audit requirements. The prototype must use mock adapters; real access is a formal government onboarding process.
- MHA ERSS-112 is state-centric and already lists IoT-based signals among supported channels. A pilot must coordinate with the relevant State/UT PSAP rather than inventing a public 112 endpoint.
- AIS-140 / applicable CMVR requirements matter for public-service vehicle telematics and emergency systems. A student prototype is not an AIS-140-certified vehicle location tracker.
- Signal priority must be integrated through the authorised city traffic-control / ATCS operator and compatible signal controllers, with conflict clearance and a safe fallback.
- Privacy and retention design must be reviewed against the DPDP Act, DPDP Rules and other applicable rules before collecting identifiable driver, passenger or number-plate data.

## 8. Reference material

1. [MoRTH road accidents and road safety — Rajya Sabha answer, 11 March 2026](https://sansad.in/getFile/annex/270/AU2178_ssGHJM.pdf?source=pqars)
2. [MoRTH — Policy for Data Sharing from the National Transport Repository, 20 August 2025](https://www.morth.gov.in/sites/default/files/circulars_document/Data-Sharing-policy-20082025-merged.pdf)
3. [MHA — Emergency Response Support System (ERSS-112)](https://www.mha.gov.in/emergency-response-support-system-erss)
4. [IIIT Hyderabad — India Driving Dataset (IDD)](https://idd.insaan.iiit.ac.in/)
5. [Raspberry Pi — AI HAT documentation](https://www.raspberrypi.com/documentation/accessories/ai-hat-plus.html)
6. [NVIDIA — Jetson Orin Nano Super Developer Kit](https://www.nvidia.com/en-in/autonomous-machines/embedded-systems/jetson-orin/nano-super-developer-kit/)
7. [Ultralytics — model catalogue and licensing](https://docs.ultralytics.com/models/)
8. [MeitY — DPDP Rules, 2025 Gazette](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf)

**Planning note:** This repository contains a technical design, not a certified safety product, legal opinion, government integration approval or validated road-safety performance claim.
