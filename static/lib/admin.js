'use strict';

define('admin/plugins/emailer-google', ['settings', 'alerts'], function (settings, alerts) {
	var ACP = {};
	var apiBase;
	var pageBase;

	ACP.init = function () {
		apiBase = config.relative_path + '/api/admin/plugins/emailer-google';
		pageBase = config.relative_path + '/admin/plugins/emailer-google';

		settings.load('emailer-google', $('.emailer-settings'), function () {
			applyAuthModeVisibility();
		});

		$('#save').on('click', saveSettings);
		$('input[name="authMode"]').on('change', applyAuthModeVisibility);
		$('[data-action="copy-redirect"]').on('click', copyRedirectUri);
		$('[data-action="oauth-connect"]').on('click', oauthConnect);
		$('[data-action="oauth-disconnect"]').on('click', oauthDisconnect);
		$('[data-action="test-send"]').on('click', testSend);
		$('[data-action="log-refresh"]').on('click', refreshLog);
		$('[data-action="log-clear"]').on('click', clearLog);
		$('[data-action="service-account-file"]').on('change', readServiceAccountFile);

		refreshStatus();
		refreshLog();
		setInterval(refreshLog, 30000);

		showFlashFromQuery();
	};

	function applyAuthModeVisibility() {
		var mode = $('input[name="authMode"]:checked').val() || 'oauth';
		$('[data-mode-section="oauth"]').toggle(mode === 'oauth');
		$('[data-mode-section="service_account"]').toggle(mode === 'service_account');
	}

	function saveSettings() {
		settings.save('emailer-google', $('.emailer-settings'), function () {
			alerts.alert({
				type: 'success',
				alert_id: 'emailer-google-saved',
				title: 'Settings saved',
				message: 'Settings persisted. Connection-dependent changes apply on the next send.',
				timeout: 3000,
			});
			refreshStatus();
		});
	}

	function copyRedirectUri() {
		var input = $('#redirectUri');
		input.select();
		try {
			document.execCommand('copy');
			alerts.success('Redirect URI copied to clipboard.');
		} catch (_err) {
			alerts.warning('Could not copy automatically — please select and copy manually.');
		}
	}

	function oauthConnect() {
		window.location.href = pageBase + '/oauth/start';
	}

	function oauthDisconnect() {
		$.ajax({
			method: 'POST',
			url: apiBase + '/oauth/disconnect',
			headers: { 'x-csrf-token': config.csrf_token },
		}).done(function () {
			alerts.success('Disconnected from Google.');
			refreshStatus();
		}).fail(function (xhr) {
			alerts.error('Disconnect failed: ' + (xhr.responseJSON && xhr.responseJSON.error || xhr.statusText));
		});
	}

	function testSend() {
		var to = $('#test-to').val();
		var $result = $('#test-result');
		$result.removeClass('alert-success alert-danger').addClass('alert-info').text('Sending…').show();
		$.ajax({
			method: 'POST',
			url: apiBase + '/test-send',
			contentType: 'application/json',
			data: JSON.stringify({ to }),
			headers: { 'x-csrf-token': config.csrf_token },
		}).done(function (resp) {
			$result.removeClass('alert-info alert-danger').addClass('alert-success')
				.text('Sent. Message-ID: ' + (resp.messageId || '(none)'));
			refreshLog();
		}).fail(function (xhr) {
			var err = (xhr.responseJSON && xhr.responseJSON.error) || xhr.statusText || 'unknown error';
			$result.removeClass('alert-info alert-success').addClass('alert-danger').text('Failed: ' + err);
			refreshLog();
		});
	}

	function refreshStatus() {
		$.ajax({ method: 'GET', url: apiBase + '/status' }).done(function (s) {
			var $badge = $('#connection-badge');
			$badge.removeClass('bg-success bg-danger bg-warning bg-secondary');
			if (!s.configured) {
				$badge.addClass('bg-secondary').text('Not configured');
			} else if (s.authMode === 'service_account') {
				$badge.addClass('bg-success').text('Service account → ' + (s.connectedAs || 'configured'));
			} else {
				$badge.addClass('bg-success').text('Connected as ' + (s.connectedAs || 'unknown'));
			}
			if (s.tokenAcquiredAt) {
				$('#token-acquired-at').text('Token acquired ' + relativeTime(s.tokenAcquiredAt));
			} else {
				$('#token-acquired-at').text('');
			}
		});
	}

	function refreshLog() {
		$.ajax({ method: 'GET', url: apiBase + '/log?limit=50' }).done(function (resp) {
			var $tbody = $('#log-tbody').empty();
			if (!resp.entries || !resp.entries.length) {
				$tbody.append('<tr><td colspan="5" class="text-muted text-center">No sends recorded yet.</td></tr>');
				return;
			}
			resp.entries.forEach(function (e) {
				var status = e.success
					? '<span class="badge bg-success">ok</span>'
					: '<span class="badge bg-danger">fail</span>';
				$tbody.append(
					'<tr>' +
						'<td><small>' + new Date(e.ts).toLocaleString() + '</small></td>' +
						'<td>' + escapeHtml(e.to || '') + '</td>' +
						'<td>' + escapeHtml(e.template || '') + '</td>' +
						'<td>' + status + '</td>' +
						'<td><small>' + escapeHtml(e.error || e.messageId || '') + '</small></td>' +
					'</tr>'
				);
			});
		});
	}

	function clearLog() {
		if (!window.confirm('Clear the recent-send log?')) return;
		$.ajax({
			method: 'DELETE',
			url: apiBase + '/log',
			headers: { 'x-csrf-token': config.csrf_token },
		}).done(function () {
			refreshLog();
			alerts.success('Log cleared.');
		});
	}

	function readServiceAccountFile(ev) {
		var file = ev.target.files && ev.target.files[0];
		if (!file) return;
		var reader = new FileReader();
		reader.onload = function () {
			$('#serviceAccountJson').val(reader.result).trigger('change');
			alerts.success('Service-account JSON loaded from file. Click Save to persist.');
		};
		reader.readAsText(file);
	}

	function showFlashFromQuery() {
		var params = new URLSearchParams(window.location.search);
		if (params.get('connected') === '1') {
			alerts.success('Connected to Google. Refresh token stored.');
			cleanQuery();
		}
		var err = params.get('error');
		if (err) {
			alerts.error(err);
			cleanQuery();
		}
	}

	function cleanQuery() {
		if (window.history && window.history.replaceState) {
			window.history.replaceState({}, document.title, window.location.pathname);
		}
	}

	function relativeTime(ts) {
		var diff = Date.now() - ts;
		if (diff < 60000) return 'just now';
		if (diff < 3600000) return Math.floor(diff / 60000) + ' min ago';
		if (diff < 86400000) return Math.floor(diff / 3600000) + ' h ago';
		return Math.floor(diff / 86400000) + ' d ago';
	}

	function escapeHtml(s) {
		return String(s).replace(/[&<>"']/g, function (c) {
			return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
		});
	}

	return ACP;
});
