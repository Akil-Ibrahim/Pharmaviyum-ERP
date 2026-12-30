# SINENSIS

SINENSIS encompasses the operating system, security configuration, system services and workstation management capabilities. It is a separate ecosystem product, not an ERP module.

SINENSIS is Pharmaviyum's own Debian-based workstation platform. Debian provides the base operating system; SINENSIS defines the standardized workstation environment, security baseline, system services and configuration lifecycle. Shared Ansible automation provisions and maintains the desired configuration; it is not a separate product or a second management plane. SINENSIS is a separate ecosystem product, not an ERP module.

SINENSIS is an independent Debian-based workstation platform for standardized pharmacy workstations within the Pharmaviyum ecosystem. It uses the Debian-supported Linux kernel and the repository's shared Ansible automation. The ERP remains an independent application layer.

SINENSIS lives in the Pharmaviyum monorepository and has a separately managed system-image lifecycle. The current QEMU/noVNC environment is an experimental development harness, not a production workstation image.

See [SINENSIS Architecture](ARCHITECTURE.md) for system boundaries, security, image lifecycle and delivery criteria. For the development VM, see [Web Desktop](web-desktop/README.md).
