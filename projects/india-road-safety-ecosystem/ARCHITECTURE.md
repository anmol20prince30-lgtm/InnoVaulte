# System Architecture

## 1. Design goals

1. Deliver immediate safety functions even when cloud connectivity is absent.
2. Reuse existing CCTV, smartphones, dashcams and fleet hardware wherever practical.
3. Represent all observations as versioned, traceable events with a common location/time format.
4. Separate detection from legal, dispatch and traffic-control authority.
5. Minimise personal data and video movement.
6. Support incremental deployment from one test junction to a district/corridor.

## 2. Logical layers

### A. Field / edge layer

| Edge node | Inputs | Local work | Output |
|---|---|---|---|
| CCTV analytics node | RTSP/ONVIF camera streams, camera calibration | Detect, track, helmet/triple-riding/wrong-way candidates, speed estimation only if calibrated | Signed event + evidence frames/clip |
| Smartphone / dashcam | Camera, GPS, accelerometer, gyroscope | Pothole/road hazard inference, motion anomaly, location tagging | Hazard event, buffered locally |
| Driver monitoring unit | Driver-facing IR camera, optional cabin illumination | Face landmarks, eye closure, head pose, yawning/distraction state | Local buzzer/voice alert, optional minimal event metadata |
| Vehicle telematics node | 6-axis IMU, GNSS, optional read-only CAN/airbag signal, SOS button | Crash candidate scoring, speed/location history, offline queue | High-priority SOS event |
| Retrofit ADAS unit | Forward camera; optional corner radar | Object detection/tracking, TTC/risk calculation, lane confidence | Audio/visual warning |
| Junction controller gateway | Approved signal controller / ATCS interface | Authenticated priority request and controller handshake | Controller-approved phase transition |

**ESP32 is for deterministic sensor I/O and connectivity, not multi-camera computer vision.** Use a Linux edge computer or phone for vision inference.

### B. Connectivity layer

- **MQTT over TLS** for telemetry, heartbeat, device status and compact event messages.
- **HTTPS REST** for user actions, evidence metadata, workflows, dashboard queries and agency connectors.
- **Store-and-forward** on the edge: SQLite or a small durable queue plus local evidence ring buffer.
- **Cellular:** 4G LTE Cat-1/Cat-4 or a supported modem; optional dual-SIM for critical fleet deployments. Do not assume continuous 4G/5G along every highway.
- **Fallback:** configured SMS for short emergency payloads where the approved modem/network supports it; otherwise retain the incident locally and send immediately after service returns.
- **Time:** GNSS time where available plus NTP when connected; preserve UTC event time, monotonic sequence and clock-quality metadata.

### C. Platform / cloud layer

1. **Device gateway:** mutual device authentication, schema validation, rate limits and tenant/district routing.
2. **Event ingestion:** MQTT broker (Mosquitto for MVP; EMQX at scale), then Redis Streams for a compact pilot or Kafka/Redpanda for large multi-district ingestion.
3. **Application services:** FastAPI services for identity, event intake, evidence, repair workflow, dispatch workflow and agency adapters.
4. **Data stores:**
   - PostgreSQL + PostGIS: devices, roads, junctions, events, maintenance tickets, route geometry and access control.
   - TimescaleDB extension: high-volume time-series telemetry.
   - S3-compatible object storage / MinIO: encrypted evidence clips, photographs and model artefacts.
   - Redis: cache, rate-limits and short-lived operational state.
5. **Analytics:** Python batch jobs, XGBoost/LightGBM, geospatial aggregation, MLflow model registry and scheduled risk-map refresh.
6. **Operations UI:** React + MapLibre/Leaflet for maps; Grafana for service/device health; separate views by agency and role.

A hackathon deployment can start with one FastAPI service, Mosquitto, PostgreSQL/PostGIS, MinIO and a simple React dashboard. Split into services only when volume or team size justifies it.

## 3. Module-level design

### 3.1 CCTV violation and infrastructure monitoring

**Pipeline**

1. Connect to authorised NVR/CCTV feeds through RTSP/ONVIF.
2. Decode frames with GStreamer/OpenCV; run a compact detector (YOLO-family candidate, RT-DETR or another properly licensed model).
3. Track vehicles and people across frames using ByteTrack/OC-SORT.
4. Apply task-specific logic:
   - **Helmet:** classify rider/head region and helmet presence; require a stable track and sufficient pixel resolution.
   - **Triple riding:** associate person tracks with a motorcycle track over multiple frames; use temporal persistence to reduce overlap errors.
   - **Wrong side:** compare track trajectory with a road/lane direction polygon configured by an operator; do not infer direction from a single frame.
   - **Speed:** use calibrated camera geometry with known road-plane distances and time, or a certified/validated radar speed input. Pixel motion alone is not a reliable legal speed measurement.
   - **ANPR:** capture multiple clear plate frames, OCR them, retain confidence and raw evidence; low-confidence reads go to review.
5. Build a case bundle: event ID, camera ID, site coordinates, timestamps, lane, model version, confidence, annotated frame, short clip, plate candidates and integrity hash.
6. Queue the case in a police review console. The authorised officer checks the evidence and chooses approve, reject or request re-capture.
7. Only an authorised, approved connector may submit to the official eChallan system.

**Important:** “Automated violation detection” is not the same as permission to automatically issue a legally valid challan. The MVP only creates reviewable evidence cases.

**Pothole / hazard workflow**

- Phone camera or dashcam provides images; GPS provides a location estimate; IMU spikes provide corroborating evidence.
- A detector/segmenter estimates pothole or debris region and severity indicators (relative width/area, depth proxy, repeated impact signature).
- The phone sends coordinates, heading, road segment, timestamp, image reference and confidence.
- PostGIS snaps observations to a road segment. Nearby repeated detections are clustered; reports from independent vehicles raise confidence.
- A maintenance dashboard deduplicates the reports, classifies responsible owner/road class (where known), assigns inspection/repair status and exports a work order.
- A human site inspection confirms severity before repair closure. Camera-based depth is an estimate, not a survey measurement.

### 3.2 Driver monitoring and sobriety

**DMS**

- Mount a driver-facing 850 nm IR camera so night operation is practical without dazzling the driver.
- Estimate face landmarks, eyelid closure/PERCLOS, yawning, head nods and gaze-away duration as a temporal sequence.
- Use a short rolling window and a state machine (normal → warning → high-risk warning) rather than a one-frame alarm.
- Trigger buzzer/voice/haptic alert locally; send only alert metadata to the fleet dashboard by default.
- Driver glasses, masks, occlusion, camera angle, skin-tone/lighting variation and sun glare must be tested. Do not claim a diagnosis of sleepiness; this is a driver-risk warning.

**Alcohol interlock**

- A low-cost MQ-3 semiconductor module is suitable only for a bench demonstration of response to alcohol vapour. It is affected by environmental conditions and is not a calibrated, evidentiary breath-alcohol instrument.
- A real product should use a calibrated electrochemical fuel-cell breath sensor with replaceable mouthpiece, sample-quality check, tamper detection, calibration records and a compliant test protocol.
- The starter-inhibit relay must be electrically isolated, fused and installed by a qualified automotive technician after vehicle-specific review.
- The interlock may prevent a *new start* after a valid failed test; it must **never stop a running engine**. Provide documented safe failure handling, emergency override/recovery and maintenance procedures.
- Treat this module as a separate certified engineering programme, not a weekend vehicle modification.

### 3.3 Retrofit ADAS

**MVP scope: warning only.**

- Front camera detects cars, trucks, buses, two-wheelers, three-wheelers, pedestrians, cyclists, stray cattle/dogs, cones and relevant road hazards.
- Tracking and relative-motion estimates calculate time-to-collision (TTC) or time-gap risk. A monocular camera does not directly provide robust metric depth in all conditions; use conservative estimates, calibrated geometry, stereo/depth, or radar where safety requires it.
- Forward-collision warning is based on a risk state, not just “object close”.
- Lane-departure warnings are enabled only when lane confidence is high. Indian roads often have missing, faded or ambiguous lane markings, so the feature must suppress unreliable warnings.
- Blind-spot detection should use corner radar for production. Ultrasonic modules can demonstrate low-speed proximity but are not a robust highway blind-spot sensor.
- Audio/visual warning goes to the driver. Do not add steering or braking actuation in the first retrofit version.

### 3.4 Predictive accident-risk intelligence

**Inputs**

- Aggregated police/MoRTH/iRAD/eDAR crash events, where data access is authorised.
- Road geometry, junction type, speed limit, roadworks, surface/maintenance reports and lighting.
- Aggregated traffic volume/speed by time window.
- Weather and visibility (rain, fog, heat, low visibility).
- Violation and near-miss trends, explicitly labelled as proxy signals rather than crash records.

**Analytics**

- Convert the road network into segments or H3/geohash cells and fixed time windows.
- Use rate-normalised historical counts and Empirical Bayes/Bayesian smoothing so low-volume segments are not over-ranked by chance.
- Start with interpretable Poisson/negative-binomial regression and LightGBM/XGBoost for candidate risk ranking.
- Validate with time-separated data and hold out geographies; prevent leakage from future events.
- Show risk score, uncertainty, top contributing features, observation count and last refresh time.
- Output **candidate high-risk zones** and suggested patrol/engineering actions. Only the competent authority can officially designate a blackspot.

### 3.5 Crash SOS, dispatch and green corridor

**Crash detection**

- Fuse high-g IMU peak, angular velocity/rollover pattern, speed change, GNSS movement and (if safely available) a read-only vehicle airbag/impact event.
- Reject pothole-only vibration by requiring multi-sensor agreement or a strong single high-severity signature.
- Start a short local audible countdown; let the occupant cancel a false alarm. Do not delay an explicitly pressed SOS.
- Send location, heading, event time, severity confidence, callback ID, vehicle identity only where authorised, and a map link.
- If mobile data fails, queue the event, attempt an approved SMS route and retry with priority. Keep a visible manual SOS button.
- Use a test receiver for demos. For live deployment, integrate with the relevant State/UT ERSS-112 PSAP through its approved process.

**Green corridor**

1. Dispatch operator confirms the ambulance and destination.
2. Routing service selects a route using live traffic / road closure information.
3. The system sends signed priority requests to the authorised traffic-control centre.
4. Each junction controller independently checks route, direction, conflict matrix, pedestrian clearance and timing constraints.
5. The controller acknowledges, grants or rejects the request and executes safe phase transitions.
6. Vehicle passage is detected/confirmed; priority is released and normal signal plan restored.
7. Any communication/controller fault returns to the normal locally configured signal plan. A central application must never force a conflicting green.

Use SUMO or a simulated controller for the hackathon. Live pre-emption is a later city-authority integration.

## 4. Edge versus cloud responsibilities

| Function | Edge | Cloud |
|---|---|---|
| Drowsiness/distraction | Yes: infer and alarm locally | Fleet trends and model updates |
| ADAS warnings | Yes: immediate local warning | Diagnostics and fleet analytics |
| Crash detection | Yes: fuse sensors, countdown, queue SOS | Incident coordination and audit |
| CCTV analytics | Yes: detect, track, create compact evidence | Review workflow, retention and authorised challan adapter |
| Potholes | Yes: candidate inference and GPS capture | Deduplicate, route to road owner, track repair |
| Risk prediction | Optional local counter | Historical modelling, risk maps and patrol planning |
| Green corridor | Controller safety logic remains local | Route coordination and priority orchestration |

**Connectivity policy:** local safety actions must not require a cloud round-trip. Keep raw video in an encrypted local ring buffer, upload event-only clips when permitted, and apply back-pressure when bandwidth is poor. Each event is assigned a stable UUID and sequence number so retries are idempotent.

## 5. Common event envelope

All modules emit a standard envelope. Module-specific fields belong in `payload`.

```json
{
  "schema_version": "1.0",
  "event_id": "uuid",
  "event_type": "crash.candidate",
  "module": "vehicle_sos",
  "device_id": "device-001",
  "tenant_id": "pilot-district-01",
  "observed_at": "2026-12-12T14:00:00Z",
  "received_at": null,
  "sequence": 1042,
  "location": {
    "lat": 25.0000,
    "lon": 82.0000,
    "accuracy_m": 8.0,
    "heading_deg": 142.0,
    "speed_kph": 38.0
  },
  "confidence": 0.91,
  "severity": "high",
  "model": {
    "name": "crash-fusion-v0.1",
    "version": "0.1.0"
  },
  "evidence": [
    {
      "type": "sensor_window",
      "object_key": "evidence/2026/12/event-id.json",
      "sha256": "hex-digest"
    }
  ],
  "offline_generated": true,
  "payload": {
    "impact_g": 4.2,
    "rollover_candidate": false,
    "cancelled": false
  },
  "integrity": {
    "key_id": "device-key-001",
    "signature": "base64-signature"
  }
}
```

Coordinates and numbers above are illustrative, not a measured crash or location. Devices must not invent values when a sensor is unavailable; omit the field or set it to null.

## 6. Reliability, security and privacy

- Device identity: per-device certificates or provisioned asymmetric keys; revoke lost devices.
- Transport: TLS, preferably mutual TLS for managed devices. Encrypt evidence at rest.
- Event integrity: sign event envelopes, keep sequence numbers and hash evidence files. Record clock quality and late-arrival status.
- Application security: OAuth2/OIDC, role-based permissions, least privilege, district/agency scoping and immutable audit logs.
- Firmware/model delivery: signed updates, staged rollout, rollback, watchdog and power-loss recovery.
- Data minimisation: DMS inference stays in-cabin; no continuous upload of faces or cabin video by default. ANPR and evidence clips are accessible only to authorised roles.
- Retention: policy by event category and purpose; delete/expire evidence automatically when lawful retention ends. Legal holds are explicit and logged.
- Privacy: publish notices where required, define purpose and lawful basis, execute agency data-sharing agreements and complete security/privacy review before a pilot.
- Model governance: record dataset provenance, licence, annotation guideline, evaluation set, model version, confidence threshold and rollback history.

## 7. Failure modes and safe states

| Failure | Required behaviour |
|---|---|
| No internet | Continue local DMS/ADAS warning; persist crash/hazard/violation events; retry with backoff |
| Bad GNSS | Keep event with location quality flagged; never invent precise coordinates |
| Camera occluded / low light | Mark degraded state; suppress low-confidence legal case; raise device-health alert |
| Model drift | Monitor error by time/weather/road type; revert to last validated model |
| Duplicate SOS | Idempotency key and dispatcher deduplication; do not silently drop a separate incident |
| Signal link loss | Local controller returns to its approved default timing plan |
| Alcohol sensor fault / stale calibration | Do not assert a reliable measurement; enter documented safe service state |
| DMS camera blocked | Warn that DMS is unavailable; do not label driver as drowsy |

## 8. Operational dashboards

- **Traffic police:** candidate violation queue, evidence clip/frame, camera status, reviewer decision, audit trail.
- **Road authority:** pothole clusters, severity estimate, road-owner mapping, inspection/repair SLA, before/after proof.
- **Fleet manager:** DMS warnings, device uptime, crash alerts, maintenance/calibration status; privacy-scoped.
- **Emergency dispatch:** confirmed incident queue, caller callback, exactness/age of location, nearest available ambulance, ETA and hospital capacity feed if authorised.
- **Traffic-control centre:** ambulance route, junction requests, acknowledgements, phase status and safe release state.
- **District command dashboard:** candidate risk hotspots, crash trends, patrol recommendations and intervention effectiveness.

## 9. Authority and integration boundaries

MoRTH's National Transport Repository policy states that access to Vahan/Sarathi/eChallan/eDAR/FASTag data is controlled and uses formal request, approval and security safeguards. MHA's ERSS-112 page lists IoT-based signals among channels, but that does not imply an open public API. Build adapters behind interfaces and use mocks until a state authority grants access.

Production integrations should be undertaken by a government-designated agency or approved delivery partner under written agreements. A hackathon team should not scrape personal data portals, use personal credentials, connect to live signal wiring or send simulated emergencies to real emergency centres.
