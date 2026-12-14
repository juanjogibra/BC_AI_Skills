---
name: ado-boards-desactivado-pipeline
description: "En la org Azure DevOps de BCN, Boards se mantiene desactivado en todos los proyectos con una pipeline horaria (decisión del usuario, 14/12/2026)"
metadata:
  node_type: memory
  type: project
  modified: 2026-12-14T10:34:49.467Z
---

Decisión del usuario (14/12/2026): en la organización Azure DevOps de BCN ningún proyecto debe tener Azure Boards activo, tampoco los nuevos, sin pasos manuales.

Lo hace una pipeline horaria en el proyecto "GENERAL BCN", repo "ADO Automation" (el README del repo explica la identidad y la autenticación sin secretos). Copia local del script: `{{USERPROFILE}}\Scripts\Disable-AdoBoards.ps1` (sin -Apply solo lista; -Enable revierte). La organización está en el nivel gratuito de agentes hospedados, así que la pipeline consume una parte notable de los minutos.

**Why:** Azure DevOps no permite desactivar Boards por defecto para proyectos nuevos.
**How to apply:** si Boards reaparece o la pipeline falla, revisar esa pipeline y su conexión de servicio; no proponer pasos manuales por proyecto. No anotar aquí IDs de apps ni de tenants (la memoria se exporta a un repo público).
