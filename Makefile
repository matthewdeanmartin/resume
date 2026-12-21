KACLM = uvx --from keepachangelog-manager-fork==6.10.1 kaclm

.PHONY: check changelog-check changelog-add

check: changelog-check
	npm --prefix hire-matt run quality

changelog-check:
	$(KACLM) validate

changelog-add:
	$(if $(strip $(TYPE)),,$(error Missing TYPE))
	$(if $(strip $(MSG)),,$(error Missing MSG))
	$(KACLM) add -t "$(TYPE)" -m "$(MSG)"
