# ESSENTYS

ESSENTYS is Pharmaviyum's Enterprise Workstation Platform for pharmacy infrastructure, based on Debian. It is a separate ecosystem product, not an ERP module.

ESSENTYS standardizes, provisions, configures, secures and manages the workstation lifecycle. Debian provides the base operating system; shared Ansible automation applies and maintains the desired configuration.

ESSENTYS is an independent Enterprise Workstation Platform for pharmacy infrastructure within the Pharmaviyum ecosystem, based on Debian. It uses the Debian-supported Linux kernel and the repository's shared Ansible automation. The ERP remains an independent application layer.

ESSENTYS lives in the Pharmaviyum monorepository and has a separately managed system-image lifecycle. The current QEMU/noVNC environment is an experimental development harness, not a production workstation image.

See [ESSENTYS Architecture](ARCHITECTURE.md) for system boundaries, security, image lifecycle and delivery criteria. For the development VM, see [Web Desktop](web-desktop/README.md).
