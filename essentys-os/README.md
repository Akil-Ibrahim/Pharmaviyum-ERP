# ESSENTYS

ESSENTYS is Pharmaviyum's Debian-based Enterprise Pharmacy Infrastructure Platform. It defines managed server and workstation profiles for pharmacy infrastructure and provides a thin operator-facing management surface.

## Responsibility boundaries

- **Debian** provides the base operating system and supported kernel.
- **ESSENTYS** owns pharmacy infrastructure profiles, node lifecycle and the management experience.
- **Ansible** is the shared automation and execution mechanism for provisioning, configuration and approved application deployment. ESSENTYS must not introduce a second automation engine.
- **Pharmaviyum ERP** is an independent application workload. ESSENTYS is a managed deployment option, not an ERP runtime prerequisite.
- **VERIDARIUM** is an independent Quality Engineering product. ESSENTYS may expose approved runs and evidence through APIs; VERIDARIUM owns test execution, assertions and QA evidence. It normally runs centrally or in CI, not as a mandatory service on each pharmacy server.

## Intended pharmacy-server flow

1. Install and validate the supported Debian baseline.
2. Apply the ESSENTYS server profile and security baseline.
3. An authorized operator selects the site, host and approved ERP release in ESSENTYS.
4. ESSENTYS invokes the repository's reviewed Ansible automation.
5. Ansible reports deployment and readiness results to ESSENTYS.
6. VERIDARIUM performs approved checks against a suitable test environment; production promotion remains subject to release policy and human approval.

This is the target operating model. The management UI and end-to-end workflow are not yet claimed as implemented.

## Current implementation status

The repository contains an experimental QEMU/noVNC Debian development harness; it is not a production ESSENTYS image. The current `ansible/playbooks/deploy.yml` runs Docker, PostgreSQL and backend roles and checks backend readiness. It does not currently include the existing Nginx role or establish a complete ESSENTYS-driven deployment workflow. See [Ansible testing and operational limits](../ansible/TESTING.md).

## Architecture and development

- [ESSENTYS architecture (English)](ARCHITECTURE.md)
- [Management Layer Architecture (English)](MANAGEMENT_LAYER_ARCHITECTURE.md)
- [UI and Management API Architecture (English)](ESSENTYS_UI_AND_API_ARCHITECTURE.md)
- [Архитектура UI и Management API ESSENTYS (русский)](ESSENTYS_UI_AND_API_ARCHITECTURE.ru.md)
- [Read-only Inventory API Contract (English)](ESSENTYS_READ_ONLY_INVENTORY_API.md)
- [Контракт read-only Inventory API ESSENTYS (русский)](ESSENTYS_READ_ONLY_INVENTORY_API.ru.md)
- [Архитектура управляющего слоя ESSENTYS (русский)](MANAGEMENT_LAYER_ARCHITECTURE.ru.md)
- [Архитектура ESSENTYS (русский)](ARCHITECTURE.ru.md)
- [QEMU/noVNC Web Desktop](web-desktop/README.md)
- [Pharmaviyum product ecosystem](../docs/PRODUCT_ECOSYSTEM_OVERVIEW.md)
