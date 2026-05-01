<div class="acp-page-container">
	<!-- IMPORT admin/partials/settings/header.tpl -->

	<div class="row m-0">
		<div id="spy-container" class="col-12 px-0 mb-4" tabindex="0">

			<!-- Status -->
			<div class="card mb-3">
				<div class="card-header d-flex align-items-center justify-content-between">
					<span>Connection status</span>
					<span id="connection-badge" class="badge bg-secondary">Loading…</span>
				</div>
				<div class="card-body">
					<small class="text-muted" id="token-acquired-at"></small>
				</div>
			</div>

			<form role="form" class="emailer-settings">

				<!-- Auth mode toggle -->
				<div class="card mb-3">
					<div class="card-header">Authentication mode</div>
					<div class="card-body">
						<div class="form-check">
							<input class="form-check-input" type="radio" name="authMode" id="authMode-oauth" value="oauth">
							<label class="form-check-label" for="authMode-oauth">
								<strong>OAuth web flow</strong>
								<div class="text-muted small">Personal Gmail or Workspace user. One-click consent in this page.</div>
							</label>
						</div>
						<div class="form-check mt-2">
							<input class="form-check-input" type="radio" name="authMode" id="authMode-sa" value="service_account">
							<label class="form-check-label" for="authMode-sa">
								<strong>Service account (Workspace only)</strong>
								<div class="text-muted small">Domain-wide delegation. Requires Workspace admin to grant the <code>https://mail.google.com/</code> scope.</div>
							</label>
						</div>
					</div>
				</div>

				<!-- OAuth section -->
				<div class="card mb-3" data-mode-section="oauth">
					<div class="card-header">OAuth credentials</div>
					<div class="card-body">
						<div class="mb-3">
							<label class="form-label" for="redirectUri">Authorized redirect URI</label>
							<div class="input-group">
								<input type="text" class="form-control font-monospace" id="redirectUri" value="{redirectUri}" readonly>
								<button class="btn btn-outline-secondary" type="button" data-action="copy-redirect">
									<i class="fa fa-copy"></i> Copy
								</button>
							</div>
							<small class="text-muted">
								Paste this into your OAuth client's <em>Authorized redirect URIs</em> in
								<a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noopener">Google Cloud Console</a>.
							</small>
						</div>
						<div class="row">
							<div class="col-md-6 mb-3">
								<label class="form-label" for="clientId">Client ID</label>
								<input type="text" class="form-control" id="clientId" name="clientId" autocomplete="off">
							</div>
							<div class="col-md-6 mb-3">
								<label class="form-label" for="clientSecret">Client secret</label>
								<input type="password" class="form-control" id="clientSecret" name="clientSecret" autocomplete="off">
							</div>
						</div>
						<div class="mb-3">
							<label class="form-label" for="accountAddress">Send-as email address</label>
							<input type="email" class="form-control" id="accountAddress" name="accountAddress" placeholder="forum@example.com">
							<small class="text-muted">
								Must be the authenticated account or one of its verified Send-As aliases.
								Auto-populated after Connect if left blank.
							</small>
						</div>
						<input type="hidden" id="refreshToken" name="refreshToken">
						<input type="hidden" id="connectedEmail" name="connectedEmail">
						<input type="hidden" id="tokenAcquiredAt" name="tokenAcquiredAt">

						<button type="button" class="btn btn-primary" data-action="oauth-connect">
							<i class="fa fa-google"></i> Connect with Google
						</button>
						<button type="button" class="btn btn-outline-danger" data-action="oauth-disconnect">
							<i class="fa fa-unlink"></i> Disconnect
						</button>
					</div>
				</div>

				<!-- Service-account section -->
				<div class="card mb-3" data-mode-section="service_account" style="display: none;">
					<div class="card-header">Service account</div>
					<div class="card-body">
						<div class="mb-3">
							<label class="form-label" for="impersonationEmail">Impersonation email</label>
							<input type="email" class="form-control" id="impersonationEmail" name="impersonationEmail" placeholder="forum@yourdomain.com">
							<small class="text-muted">The Workspace user the service account will impersonate (the <em>From:</em> address).</small>
						</div>
						<div class="mb-3">
							<label class="form-label" for="serviceAccountJson">Service-account JSON</label>
							<textarea class="form-control font-monospace" id="serviceAccountJson" name="serviceAccountJson" rows="8" spellcheck="false" placeholder="{ &quot;type&quot;: &quot;service_account&quot;, ... }"></textarea>
							<input type="file" class="form-control mt-2" data-action="service-account-file" accept="application/json">
							<small class="text-muted">
								Paste the JSON or upload the file. Enable
								<a href="https://support.google.com/a/answer/162106" target="_blank" rel="noopener">domain-wide delegation</a>
								for this client and grant the scope <code>https://mail.google.com/</code> in your Workspace admin console.
							</small>
						</div>
					</div>
				</div>

			</form>

			<!-- Test send -->
			<div class="card mb-3">
				<div class="card-header">Send test email</div>
				<div class="card-body">
					<div class="input-group mb-2">
						<input type="email" class="form-control" id="test-to" placeholder="recipient@example.com">
						<button class="btn btn-primary" type="button" data-action="test-send">
							<i class="fa fa-paper-plane"></i> Send
						</button>
					</div>
					<div id="test-result" class="alert" style="display: none;"></div>
				</div>
			</div>

			<!-- Recent sends -->
			<div class="card mb-3">
				<div class="card-header d-flex align-items-center justify-content-between">
					<span>Recent sends</span>
					<div>
						<button class="btn btn-sm btn-outline-secondary" data-action="log-refresh">
							<i class="fa fa-refresh"></i> Refresh
						</button>
						<button class="btn btn-sm btn-outline-danger" data-action="log-clear">
							<i class="fa fa-trash"></i> Clear
						</button>
					</div>
				</div>
				<div class="card-body p-0">
					<table class="table table-sm mb-0">
						<thead>
							<tr>
								<th>Time</th>
								<th>To</th>
								<th>Template</th>
								<th>Status</th>
								<th>Detail</th>
							</tr>
						</thead>
						<tbody id="log-tbody">
							<tr><td colspan="5" class="text-muted text-center">Loading…</td></tr>
						</tbody>
					</table>
				</div>
			</div>

		</div>
	</div>
</div>
