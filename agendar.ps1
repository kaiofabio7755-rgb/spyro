# Cria (ou remove, com -Remover) a tarefa do Windows que minera as Ofertas Escaladas todo dia.
param([string]$Hora = '07:00', [switch]$Remover)
$ErrorActionPreference = 'Stop'
$nome = 'Spyro - Mineracao diaria'
if ($Remover) {
  Unregister-ScheduledTask -TaskName $nome -Confirm:$false
  Write-Host 'Mineracao diaria desligada.'
  exit
}
$node = (Get-Command node.exe).Source
# O conhost sem janela evita que um terminal apareca na tela.
$acao = New-ScheduledTaskAction -Execute "$env:SystemRoot\System32\conhost.exe" -Argument "--headless `"$node`" minerar.js BR" -WorkingDirectory $PSScriptRoot
$quando = New-ScheduledTaskTrigger -Daily -At $Hora
$opcoes = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -RunOnlyIfNetworkAvailable -ExecutionTimeLimit (New-TimeSpan -Hours 1) -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName $nome -Action $acao -Trigger $quando -Settings $opcoes -Description 'Minera ofertas escaladas no Spyro.' -Force | Out-Null
Write-Host "Mineracao diaria ligada, todo dia as $Hora."
