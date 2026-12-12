# Recommended Tech Stack and Planning BOM

## 1. AI / computer-vision model choices

Treat the models below as candidates to benchmark on real local footage, not as a guaranteed accuracy ranking.

| Task | Candidate model / library | Why | Deployment notes |
|---|---|---|---|
| CCTV object detection | YOLO11n / YOLO26n, RT-DETR small | Compact detector for people, bikes, cars, trucks, buses, animals and hazards | Benchmark ONNX/TensorRT; include local classes and night/weather samples |
| Multi-object tracking | ByteTrack or OC-SORT | Stable vehicle/person tracks for triple-riding and wrong-side logic | Keep IDs across frames; tune occlusion handling |
| Helmet / rider association | Custom small detector or two-stage classifier | Helmet is small; person-to-bike association needs a dedicated evaluation | Train with Indian helmets, scarves, pillion overlap, low-resolution CCTV |
| ANPR | Plate detector + PaddleOCR | Separates plate localisation from OCR | State/plate-format variation, motion blur and privacy controls matter |
| Potholes | YOLO segmentation / DeepLabV3+ | Region mask gives approximate surface area and boundary | Add smartphone IMU evidence and repeated GPS reports |
| Driver monitoring | MediaPipe Face Landmarker / lightweight landmark model + temporal rules | Eye closure, yawning, head pose and gaze are time-series signals | IR camera, local inference, camera-fit checks; avoid one-frame decisions |
| ADAS | Object detector + tracker + lane segmentation | Supports risk estimation for mixed traffic | TTC must be conservative; monocular depth is uncertain; consider radar |
| Risk prediction | XGBoost / LightGBM; Poisson or negative-binomial baseline | Tabular, explainable risk ranking | Time/geography holdouts, exposure normalisation, uncertainty reporting |
| Crash sensing | Rule-based sensor fusion first; optional small classifier later | Easier to validate and audit than a black-box crash classifier | IMU + GNSS + cancellation + false-positive tests |

### Indian data strategy

Start with the **India Driving Dataset (IDD)** from IIIT Hyderabad. Its published description reports 10,000 images with 34 classes from 182 drive sequences in Indian road conditions. It is useful for pretraining and benchmark work, but it does not replace a consented local dataset of your target cameras, road types, lighting and weather.

Add locally collected and reviewed footage for:
- motorcycles with one/two/three riders and varied helmets;
- auto-rickshaws, e-rickshaws, cycle-rickshaws and carts;
- cattle, dogs, pedestrians, cyclists and roadside vendors;
- buses, trucks, tractors and construction vehicles;
- poor lane markings, wrong-way movement, rain, fog, glare, night and crowded junctions;
- potholes, open drains, debris, waterlogging and broken shoulders.

Create a written annotation guide. Split train/validation/test by **camera and date**, not random adjacent video frames, to avoid leakage.

### Model licensing warning

Ultralytics lists YOLOv5u, YOLOv8, YOLO11 and YOLO26 under AGPL-3.0 by default. Its licensing page says a closed-source commercial/embedded deployment requires an Enterprise licence unless the entire covered project is released under AGPL-3.0. Decide the product's open-source/commercial model before selecting the production detector. Verify the exact code, weights, training data and export-runtime licences individually.

For an academic demonstrator, YOLO with correct licence compliance is convenient. For a proprietary product, get a written licence position or choose a model stack with compatible code and weight licences after legal review.

## 2. Edge compute tiers

| Tier | Hardware | Best use | Recommendation |
|---|---|---|---|
| Zero extra compute | Existing laptop / desktop with webcam or recorded footage | Hackathon and model evaluation | **Start here**; do not buy an accelerator before measuring model load |
| Low-cost edge | Raspberry Pi 5 + AI HAT+ (13 TOPS) + camera + active cooling | One camera stream / modest edge inference after model conversion | Good first roadside prototype; validate model support and FPS |
| Higher edge | Raspberry Pi 5 + AI HAT+ (26 TOPS) | More demanding compatible vision workloads | Consider only after a measured need |
| Multi-camera / heavy CV | NVIDIA Jetson Orin Nano Super Developer Kit (67 INT8 TOPS, 8 GB RAM) | Several vision models, multi-stream or heavier segmentation | More capable but costlier; not the cheapest starting point |
| Sensor control | ESP32 / ESP32-S3 | IMU, GNSS UART, buzzer, button, LTE modem control, watchdog | Use for deterministic I/O, not YOLO inference |

Raspberry Pi documentation describes AI HAT+ variants at 13 TOPS and 26 TOPS and local inference on Pi 5. NVIDIA lists Jetson Orin Nano Super at 67 INT8 TOPS, 8 GB LPDDR5 and 7–25 W power. TOPS alone is not a throughput guarantee: benchmark the selected model, image size, camera count, thermal enclosure and power supply.

## 3. Embedded hardware and sensors

### A. Roadside CCTV node

- Reuse an authorised IP CCTV stream / NVR through RTSP or ONVIF.
- Edge computer: Pi 5 + supported AI accelerator for a single-stream proof of concept; Jetson Orin Nano Super for a heavier multi-stream trial.
- Storage: high-endurance microSD for prototype; NVMe/SSD for continuous evidence buffering.
- Connectivity: Ethernet/PoE where possible; 4G router for remote sites.
- Environmental: ventilated sealed enclosure, surge protection, UPS/battery backup and thermal monitoring.
- Camera: fixed lens with enough pixel density at the enforcement zone; IR/night capability and fixed geometry for speed calibration.

### B. Smartphone / pothole sensing

- Android phone with GPS/GNSS, camera, accelerometer and gyroscope.
- Optional external dashcam for repeatable capture.
- Software stores a short frame around an IMU bump; it does not upload every road frame.
- Use camera + IMU + GPS corroboration. One acceleration spike is not a pothole label: speed breakers, manholes, braking and device mounting can cause similar signals.

### C. Vehicle crash / SOS node

| Part | Purpose | Prototype guidance |
|---|---|---|
| ESP32 dev board | Sensor polling, state machine, communications | Use stable 3.3 V logic and watchdog |
| MPU6050 6-axis IMU | Acceleration + gyro | Adequate for a basic bench prototype; mount rigidly and validate orientation |
| GNSS receiver + antenna | Location, speed, heading and time | Prefer multi-constellation receiver; assess NavIC support for regulated vehicle applications |
| 4G LTE modem | Data and optional SMS fallback | Check operator bands, antenna and modem certification |
| SOS / cancel buttons | User-initiated SOS and false-alarm cancellation | Physical, reachable and debounced |
| Buzzer / LED | Local confirmation and warning | Operate locally without cloud |
| Automotive DC-DC + fuse | Power conditioning | Vehicle load dump, reverse polarity, EMI and brownout protection need engineering review |

An MPU6050 is not a crash detector by itself. A road bump can exceed a naive threshold; use sensor fusion, calibration, location/speed context and test data. Do not connect prototype wiring into airbags or safety-critical CAN controls.

### D. Driver monitoring

- Near-infrared driver-facing camera (850 nm illuminator) with a fixed, vibration-resistant mount.
- Pi-class Linux compute or an automotive-grade embedded vision module for prototype inference.
- Small speaker/buzzer and optional vibration alert.
- Store state transitions and event metadata, not continuous cabin video by default.

### E. Alcohol interlock

- Use a calibrated electrochemical fuel-cell breath-sensor instrument/module with sample-quality and calibration support for serious engineering.
- MQ-3 is a low-cost semiconductor vapour sensor suitable only for a bench demonstration. Its datasheet specifies a long initial preheat period and a gas-concentration response; that is not the same thing as an evidentiary breath-alcohol reading.
- Do not use an MQ-3 breakout to enable/disable a real vehicle starter.
- Any starter-inhibit device must be professionally integrated, fused, tamper-resistant and tested so it cannot stop a running engine. Review applicable vehicle approval and alcohol-interlock standards before any road use.

### F. Retrofit ADAS

- Forward camera: wide dynamic range, automotive temperature range, secure mount.
- Optional 77 GHz automotive radar for robust relative range/closing speed.
- Corner radar is preferred for production blind-spot warning.
- Ultrasonic sensors are suitable only for low-speed proximity experiments, not highway blind-spot claims.
- Use a buzzer, small display or haptic alert; no steering/brake actuator in MVP.

## 4. Backend and software stack

| Layer | MVP choice | Scale / production direction |
|---|---|---|
| Edge inference | Python, OpenCV, GStreamer, ONNX Runtime | TensorRT on NVIDIA; supported Hailo runtime on Pi AI HAT+ |
| Embedded firmware | ESP-IDF / Arduino core for ESP32 | Secure boot, signed OTA, diagnostic logging |
| Mobile | Flutter or native Android | Offline-first sync and background location only with user permission |
| API | Python FastAPI + Pydantic | API gateway, separate event/evidence/workflow services |
| Device messaging | Mosquitto MQTT | EMQX / managed broker with mTLS |
| Queue | Redis Streams | Kafka / Redpanda for high-volume streams |
| Relational / GIS | PostgreSQL + PostGIS | Managed or government-approved database platform |
| Time series | TimescaleDB | Partitioning/retention and read replicas as required |
| Object storage | MinIO | S3-compatible encrypted object storage |
| Dashboard | React + MapLibre / Leaflet | Agency-specific roles and audited workflow |
| Monitoring | Prometheus + Grafana | Central logs, metrics, traces and alerting |
| Annotation | CVAT; review in FiftyOne | Dataset versioning and audit trail |
| Model operations | MLflow | Model registry, canary rollout and rollback |
| Simulation | SUMO | Authorised integration with compatible ATCS controllers |

For a pilot, keep the architecture small. A single FastAPI backend and PostgreSQL/PostGIS can support the first demo. Move to Kafka and separated services only when event rates and availability requirements justify it.

## 5. Planning-level prototype BOM

All INR amounts below are **budgetary estimates**, not checked supplier quotations. They vary by board revision, import duty, memory, availability and accessories. Do not buy hardware until the first software benchmark confirms the need.

| Prototype item | Planning estimate (INR) | Notes |
|---|---:|---|
| ESP32 development board | ₹300–₹700 | Sensor-controller node |
| MPU6050 breakout | ₹150–₹400 | Bench IMU; calibrate mounting |
| Basic GNSS module + antenna | ₹500–₹1,500 | Choose a receiver with the required constellation support |
| 4G LTE modem/module + antennas | ₹2,000–₹5,000 | Check band support; SIM/data extra |
| SOS/cancel buttons, buzzer, LEDs, wiring | ₹300–₹800 | Include enclosure and strain relief |
| DC-DC converter, fuse, protection | ₹500–₹1,500 | Vehicle-quality protection may cost more |
| IR USB camera / camera module | ₹1,000–₹3,000 | Lens, illuminator and mount affect cost |
| Prototype enclosure and mounting | ₹800–₹2,500 | Weather-resistant installation costs more |
| Raspberry Pi 5 board + power/cooling/storage | ₹10,000–₹16,000 | Retailer prices vary |
| Raspberry Pi AI HAT+ | ₹8,000–₹15,000 | Confirm 13/26 TOPS variant and software support |
| Optional Jetson Orin Nano Super | Vendor quote | NVIDIA lists a US $249 starting price; India landed price will differ |
| MQ-3 module for a bench-only demo | ₹150–₹500 | Never treat as a real sobriety interlock |

### Cost-conscious build combinations

**Hackathon MVP (reuse laptop + phone):**
- Laptop with webcam/recorded CCTV videos
- Android phone for pothole capture
- ESP32 + MPU6050 + GNSS + LTE for SOS simulation
- Free/open-source dashboard, local PostgreSQL/PostGIS, mock emergency/eChallan adapters
- Indicative new electronics spend: **₹4,000–₹10,000**, excluding laptop/phone, SIM/data and tools.

**Single roadside edge node:**
- Pi 5 + AI HAT+ + camera stream / test camera + enclosure + cooling + power
- Indicative total: **₹20,000–₹35,000**, excluding CCTV/NVR, mounting works, backhaul and installation.

**Single vehicle telematics demonstrator:**
- ESP32 + IMU + GNSS + 4G + SOS/cancel + protected DC power + enclosure
- Indicative total: **₹4,000–₹9,000**, excluding vehicle installation, certified sensors and any production interlock.

A real fuel-cell breathalyser, automotive-qualified radar, multi-camera highway enclosure, certified VLT unit, signal-controller integration, data connectivity and field installation require separate quotes and approvals. These can dominate the cost; they are intentionally not hidden inside the low-cost estimate.

## 6. Recommended purchase order

1. Use laptop/phone + public/consented video first; prove the model pipeline and dashboard.
2. Buy ESP32 + MPU6050 + GNSS to build/test the offline SOS state machine.
3. Add one Pi 5 edge node only after model FPS/RAM tests show the laptop demo is not enough.
4. Add AI HAT+ or Jetson based on measured throughput and camera count.
5. Buy production radar, fuel-cell breath sensor, certified VLT hardware or signal gateway only with a written pilot requirement and technical review.
