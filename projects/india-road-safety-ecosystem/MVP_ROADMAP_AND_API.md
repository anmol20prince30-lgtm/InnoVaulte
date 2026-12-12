# MVP Roadmap and API Contract

## 1. MVP scope

Build a **software-first integrated demo** before trying to retrofit a real vehicle or access a government control system.

### Demonstration journeys

1. CCTV video → object detection/tracking → violation candidate → evidence review queue.
2. Phone photo/IMU/GPS → pothole candidate → map cluster → maintenance ticket.
3. ESP32 IMU/GNSS → simulated crash candidate → local cancel countdown → test SOS receiver.
4. Aggregated public/sample records → candidate risk heatmap → patrol/engineering suggestion.
5. Ambulance GPS → route planner → simulated signal-priority request → SUMO/mock controller response.

DMS is a practical add-on using a USB/IR camera and local warnings. Alcohol interlock, legal eChallan submission, actual 112 dispatch and live signal pre-emption are **not** MVP deliverables.

## 2. Step-by-step build plan

### Phase 0 — Requirements and safety boundaries (Days 1–4)

- Select one demo geography and road type (e.g. one campus road / controlled junction).
- Identify what CCTV footage is lawfully available and who owns it.
- Write the camera position, frame rate, light/weather and lane-direction assumptions.
- Define event names, IDs, evidence format and role permissions.
- Build mock adapters for eChallan, ERSS and signal priority.
- Create a risk register: false enforcement, false SOS, privacy, unsafe relay, network loss and signal conflict.

**Exit criteria:** signed scope; no public signal/vehicle actuator; event schema agreed; footage provenance documented.

### Phase 1 — Data and model baseline (Days 5–12)

- Start with IDD plus consented local test footage.
- Label person, two-wheeler, motorcycle, rider, helmet, car, truck, bus, animal, pedestrian and pothole classes required by the chosen demo.
- Train/fine-tune one compact detector or use a compatible pretrained baseline.
- Add ByteTrack/OC-SORT and draw configured road-direction polygons.
- Test day/night, occlusion, blur, camera shake and crowded backgrounds.
- Create a held-out set from different clips/camera dates.

**Exit criteria:** reproducible inference; class-wise precision/recall reported; model and dataset versions recorded.

### Phase 2 — Common backend and dashboard (Days 13–20)

- Create FastAPI endpoints and MQTT broker.
- Add PostgreSQL/PostGIS event and road-segment tables.
- Store images/clips in MinIO or local object storage; save hashes/metadata in the database.
- Create a React map dashboard with event filters, camera health, evidence preview and reviewer action.
- Add role separation: reviewer, road-maintenance operator, fleet manager and admin.
- Add offline event ingestion and idempotent retry.

**Exit criteria:** replayed video events appear on the map; duplicates do not create duplicate cases; audit history is visible.

### Phase 3 — Smartphone pothole reporting (Days 21–27)

- Build a mobile capture page/app: photo, GPS, heading, speed (if available), phone IMU window and optional note.
- Run a pothole detector on device or at the API; keep raw uploads limited to the event.
- Snap event to nearest mapped road segment and cluster observations within a configurable radius/time window.
- Create a work-ticket state machine: reported → triaged → inspection → assigned → repaired → verified.
- Add a duplicate-report merge and an uncertain-location status.

**Exit criteria:** repeat reports cluster; map pin is reviewable; maintenance ticket can be exported even without a municipal API.

### Phase 4 — ESP32 crash/SOS demonstrator (Days 28–34)

- Connect ESP32, MPU6050, GNSS, buzzer, SOS and cancel buttons.
- Log raw IMU/GNSS data locally with sequence number and UTC time estimate.
- Start with transparent rules: impact peak + speed change + angular/roll signature, then tune against benign bumps/braking/door slams.
- Add local countdown/cancel, explicit SOS, test receiver, SMS fallback mock and offline persistence.
- Test on a bench, hand-carried sensor and controlled non-vehicle rig. Never stage a crash.

**Exit criteria:** explicit SOS always creates a priority event; duplicate retries are idempotent; no-network event is stored and later delivered; ordinary bumps do not repeatedly trigger high-severity SOS.

### Phase 5 — DMS, risk analysis and green-corridor simulation (Days 35–44)

- Add webcam/IR-based eye closure, yawning and head-nod state machine.
- Keep DMS frame processing local; show a warning and only upload event metadata.
- Aggregate public/sample crash data, traffic counts, hazards and weather into road-segment/time-window features.
- Baseline model: exposure-normalised historical rate + Poisson/negative-binomial regression; compare LightGBM/XGBoost.
- Build a candidate hotspot map with explanation and uncertainty.
- Simulate an ambulance route and signal priority in SUMO or a mock signal controller, including all-red/pedestrian clearance and timeout fallback.

**Exit criteria:** DMS can warn locally; risk map is time/geography validated; signal simulation refuses conflicting or stale requests.

### Phase 6 — Field demo and review (Days 45–50)

- Demonstrate at a campus/controlled site with written permission.
- Use only consented drivers and test passengers; do not send real emergency calls.
- Demonstrate a 30–60 minute network outage/reconnection scenario.
- Show the same event from edge generation through dashboard review and audit.
- Publish limitations, dataset provenance, measurements and known failure modes.
- Present a production-readiness gap list before proposing a government pilot.

**Exit criteria:** reproducible demo, test report, budget actuals, data handling note, stakeholder feedback and a prioritised backlog.

## 3. Suggested hackathon team split

| Role | Ownership |
|---|---|
| CV / AI | Detection, tracking, dataset labels, model evaluation, DMS |
| Embedded / IoT | ESP32 firmware, IMU/GNSS, local state machine, power |
| Backend | FastAPI, MQTT, PostgreSQL/PostGIS, evidence storage, integrations |
| Frontend / GIS | Dashboard, maps, filters, workflows and risk visualisation |
| Product / field validation | Use cases, site permission, operator workflow, KPIs, privacy and demo narrative |

A team of two can combine frontend/backend and AI/embedded. Keep vehicle wiring and traffic-controller interfaces outside student experimentation unless a qualified partner supervises.

## 4. Acceptance metrics

Set baselines before tuning; report results per camera/site and by day/night/weather.

| Area | MVP metric | Suggested acceptance approach |
|---|---|---|
| Helmet / triple riding | Per-class precision, recall, F1; confusion matrix | No automatic challan; high-confidence cases plus human review |
| Wrong-way | Track-level precision/recall | Test each lane geometry and turning movement separately |
| Speed | Absolute error against calibrated reference | Exclude uncalibrated camera estimates from enforcement |
| ANPR | Exact plate read rate by lighting / blur | Low-confidence or ambiguous plate → manual review |
| Potholes | Precision after inspection; duplicate rate; location error | Compare map clusters against physical inspection |
| DMS | Sensitivity, specificity, false alerts/hour | Test glasses, varied lighting, occlusion, camera displacement |
| Crash SOS | Detection recall and false triggers per operating hour | Test bumps, harsh braking, potholes, drops and ordinary handling |
| Offline reliability | Events retained and delivered after reconnect | Power-cycle and long outage tests |
| Platform | Event-to-dashboard latency, uptime, queue depth | Record p50/p95, do not report only averages |
| Green corridor | Simulated travel-time delta and safe-release success | Simulation only until authority/controller approval |

Do not set a single accuracy number as a claim until you have a representative held-out test set. A model that performs well on one demo video may fail on a different camera, town, season or time of day.

## 5. Common API and messaging contract

### MQTT topics

- `v1/{tenant_id}/{district_id}/{device_id}/telemetry`
- `v1/{tenant_id}/{district_id}/{device_id}/events`
- `v1/{tenant_id}/{district_id}/{device_id}/health`
- `v1/{tenant_id}/{district_id}/{device_id}/commands` (only signed, allow-listed device commands)

Use QoS 1 for important events, retained messages only for device state, TLS, per-device ACLs, unique event IDs, a sequence number and bounded retries. Never put raw personal data in a topic name.

### REST endpoints (MVP)

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/v1/events` | Ingest signed event envelope |
| GET | `/api/v1/events` | Filter events by type, time, geography and state |
| GET | `/api/v1/events/{event_id}` | Event details and audit trail |
| POST | `/api/v1/evidence/presign` | Request short-lived upload URL |
| POST | `/api/v1/hazards` | Create pothole / road-hazard observation |
| PATCH | `/api/v1/maintenance/{ticket_id}` | Update inspection / repair state |
| POST | `/api/v1/violations/{event_id}/review` | Approve, reject or flag a candidate case |
| POST | `/api/v1/incidents/{event_id}/confirm` | Dispatcher / authorised operator confirms SOS |
| POST | `/api/v1/ambulance/priority-requests` | Create a simulated or authorised route-priority request |
| GET | `/api/v1/devices/{device_id}/health` | View sensor, connectivity and model status |

Authentication should be OIDC/OAuth2 for people and mTLS/device credentials for hardware. Enforce role checks server-side; hiding a button in the browser is not access control.

### Event states

**Violation:** `observed → candidate → under_review → approved_for_external_submission → submitted → acknowledged` or `rejected`.

**Hazard:** `reported → clustered → triaged → inspection_required → assigned → repaired → verified`.

**Crash:** `candidate → countdown → cancelled` or `confirmed → dispatched → arrived → closed`. An explicit SOS bypasses the false-alarm countdown.

**Signal priority:** `requested → authorised → sent_to_controller → acknowledged → active → released` or `rejected/timeout/fault`. Signal controller safety logic always has final authority.

### Example violation event

```json
{
  "schema_version": "1.0",
  "event_id": "8e1c9a20-1f01-4b7b-a70a-6b5f240ea100",
  "event_type": "traffic.violation_candidate",
  "module": "roadside_vision",
  "device_id": "cam-junction-01",
  "observed_at": "2026-12-12T15:10:12Z",
  "sequence": 222,
  "location": {
    "lat": 25.0000,
    "lon": 82.0000,
    "accuracy_m": 4.0
  },
  "confidence": 0.94,
  "severity": "medium",
  "model": {
    "name": "helmet-triple-wrongway",
    "version": "0.1.0"
  },
  "evidence": [
    {
      "type": "video_clip",
      "object_key": "evidence/cam-junction-01/8e1c9a20.mp4",
      "sha256": "replace-with-real-hash"
    }
  ],
  "offline_generated": false,
  "payload": {
    "violation_type": "helmet_missing",
    "track_id": "track-834",
    "plate_text_candidate": null,
    "review_required": true
  },
  "integrity": {
    "key_id": "cam-key-01",
    "signature": "replace-with-device-signature"
  }
}
```

Sample values are schema examples only. Never submit sample payloads as evidence or challans.

## 6. External integration adapters

### eChallan / National Transport Repository

Create an interface such as `ChallanProvider.submit(reviewedCase)`, but implement only a local mock in the MVP. MoRTH's 20 August 2025 policy describes the National Transport Repository and formal access controls for API-based data sharing. The production adapter requires the appropriate government application, approval, purpose limitation, credentials, security audit and data agreement. The app must not scrape the public portal or store vehicle-owner data without authority.

### ERSS-112 / emergency dispatch

Create `EmergencyProvider.raiseIncident(confirmedIncident)`. The mock writes to a test dispatcher dashboard. Live integration needs the relevant State/UT PSAP's approved process and message format. ERSS is state-centric and lists IoT-based signals among its supported channels; that is not an open API grant.

### Ambulance and green corridor

Create `TrafficPriorityProvider.request(route, ambulance, incident)`. MVP uses SUMO/mock intersections. Production requires the city's traffic-control centre, authorised controller interfaces, route constraints, signal conflict matrices, pedestrian clearance and safe fallback. Keep each junction's local controller as the authority.

### Road maintenance

Create `MaintenanceProvider.createTicket(hazardCluster)`. Use CSV/PDF export or email-to-operator in the first pilot. Add municipal/NHAI APIs only after confirming the road owner, agency endpoint, authentication and service-level workflow.

## 7. Pilot entry checklist

- Written permission for cameras, road segment, test vehicle and site operations.
- Data source provenance, privacy notice, retention period and access roles.
- Model evaluation on held-out local data.
- Device electrical/power review and safe mounting.
- Crash false-positive test and manual SOS fallback.
- No live challan API, emergency centre or signal controller without written authority approval.
- Named operator responsible for reviewing events and responding to alerts.
- Rollback plan, incident log, support contact and device-disable method.
