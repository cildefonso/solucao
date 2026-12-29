# Janela com lista para marcar, usada por update, add-agent e add-engine (Windows).
# So coleta a escolha. ASCII pelo mesmo motivo de install-window.ps1; os textos vem do JSON.
param(
  [Parameter(Mandatory = $true)][string]$InputFile,
  [Parameter(Mandatory = $true)][string]$OutputFile
)
$ErrorActionPreference = 'Stop'

try {
  Add-Type -AssemblyName PresentationFramework, PresentationCore, WindowsBase
  $data = [IO.File]::ReadAllText($InputFile) | ConvertFrom-Json

  [xml]$xaml = @'
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
        Width="720" SizeToContent="Height" WindowStartupLocation="CenterScreen" MinWidth="480" MinHeight="220"
        Background="#F6F7FB" FontFamily="Segoe UI" FontSize="13">
  <DockPanel>
    <Border DockPanel.Dock="Top" Background="#2405ED" Padding="20,12">
      <StackPanel>
        <TextBlock x:Name="Heading" Foreground="White" FontSize="19" FontWeight="SemiBold"/>
        <TextBlock x:Name="Folder" Foreground="White" Opacity="0.85" TextTrimming="CharacterEllipsis"/>
      </StackPanel>
    </Border>
    <Border DockPanel.Dock="Bottom" Background="White" BorderBrush="#DDE0EA" BorderThickness="0,1,0,0" Padding="20,12">
      <DockPanel>
        <StackPanel DockPanel.Dock="Right" Orientation="Horizontal">
          <Button x:Name="Cancel" MinWidth="100" Padding="14,7" Margin="12,0,8,0" IsCancel="True"/>
          <Button x:Name="Confirm" MinWidth="110" Padding="14,7" IsDefault="True" Background="#2405ED" Foreground="White" BorderThickness="0" FontWeight="SemiBold"/>
        </StackPanel>
        <TextBlock x:Name="Problem" Foreground="#B00020" VerticalAlignment="Center" TextWrapping="Wrap" AutomationProperties.LiveSetting="Assertive"/>
      </DockPanel>
    </Border>
    <StackPanel DockPanel.Dock="Top" x:Name="Details" Margin="20,14,20,0"/>
    <Border DockPanel.Dock="Bottom" x:Name="MergeBox" Margin="20,0,20,14" Background="White" BorderBrush="#DDE0EA" BorderThickness="1" CornerRadius="6" Padding="16,12">
      <StackPanel>
        <TextBlock x:Name="MergeTitle" Foreground="#2405ED" FontWeight="SemiBold" TextWrapping="Wrap"/>
        <RadioButton x:Name="MergeAppend" GroupName="merge" IsChecked="True" Margin="0,6,0,0"/>
        <RadioButton x:Name="MergeSkip" GroupName="merge" Margin="0,6,0,0"/>
      </StackPanel>
    </Border>
    <Border x:Name="ListBox" Margin="20,10,20,14" Background="White" BorderBrush="#DDE0EA" BorderThickness="1" CornerRadius="6" Padding="16,12">
      <DockPanel>
        <DockPanel DockPanel.Dock="Top" Margin="0,0,0,8">
          <StackPanel x:Name="Bulk" DockPanel.Dock="Right" Orientation="Horizontal">
            <Button x:Name="All" Padding="10,3" Margin="12,0,6,0"/>
            <Button x:Name="None" Padding="10,3"/>
          </StackPanel>
          <TextBlock x:Name="ListTitle" Foreground="#2405ED" FontWeight="SemiBold" TextWrapping="Wrap" VerticalAlignment="Center"/>
        </DockPanel>
        <ScrollViewer VerticalScrollBarVisibility="Auto"><StackPanel x:Name="Items"/></ScrollViewer>
      </DockPanel>
    </Border>
  </DockPanel>
</Window>
'@

  $window = [Windows.Markup.XamlReader]::Load((New-Object System.Xml.XmlNodeReader $xaml))
  $window.MaxHeight = [Math]::Min(760, [Windows.SystemParameters]::WorkArea.Height)
  $window.Title = $data.title
  $ui = @{}
  foreach ($name in 'Heading', 'Folder', 'Details', 'Cancel', 'Confirm', 'Problem', 'MergeBox', 'MergeTitle', 'MergeAppend',
    'MergeSkip', 'ListBox', 'ListTitle', 'Items', 'Bulk', 'All', 'None') { $ui[$name] = $window.FindName($name) }

  foreach ($name in 'Heading', 'Folder', 'ListTitle') { $ui[$name].Text = $data.$name }
  foreach ($name in 'Cancel', 'Confirm', 'All', 'None', 'MergeAppend', 'MergeSkip') { $ui[$name].Content = $data.$name }
  foreach ($line in $data.details) {
    $text = New-Object Windows.Controls.TextBlock
    $text.Text = $line
    $text.TextWrapping = 'Wrap'
    $text.Margin = '0,0,0,6'
    [void]$ui.Details.Children.Add($text)
  }

  $items = @($data.items)
  if ($items.Count -eq 0) {
    $ui.ListBox.Visibility = 'Collapsed'
    $ui.Details.Margin = '20,14,20,10'
  }
  if ($items.Count -lt 4) { $ui.Bulk.Visibility = 'Collapsed' }
  # Aviso: um botao so
  if (-not $data.Cancel) { $ui.Cancel.Visibility = 'Collapsed'; $ui.Confirm.IsCancel = $true }

  # So pergunta sobre mesclar quando um item marcado tem arquivo de entrada do usuario
  function Update-Merge {
    $files = @($ui.Items.Children | Where-Object { $_.IsChecked -and $_.Tag.mergeFile } | ForEach-Object { $_.Tag.mergeFile } | Select-Object -Unique)
    $ui.MergeTitle.Text = $data.MergeTitle.Replace('{files}', ($files -join ', '))
    $ui.MergeBox.Visibility = $(if ($files.Count) { 'Visible' } else { 'Collapsed' })
  }

  foreach ($item in $items) {
    $box = New-Object Windows.Controls.CheckBox
    $label = New-Object Windows.Controls.TextBlock
    $label.Text = $item.name
    $label.TextWrapping = 'Wrap'
    $box.Content = $label
    $box.Tag = $item
    $box.Margin = '0,4'
    $box.IsChecked = [bool]$item.checked
    [Windows.Automation.AutomationProperties]::SetName($box, $item.name)
    $box.Add_Checked({ $ui.Problem.Text = ''; Update-Merge })
    $box.Add_Unchecked({ Update-Merge })
    [void]$ui.Items.Children.Add($box)
  }
  Update-Merge
  $ui.All.Add_Click({ foreach ($box in $ui.Items.Children) { $box.IsChecked = $true } })
  $ui.None.Add_Click({ foreach ($box in $ui.Items.Children) { $box.IsChecked = $false } })

  $script:result = @{ cancelled = $true }
  $ui.Confirm.Add_Click({
    $selected = @($ui.Items.Children | Where-Object { $_.IsChecked } | ForEach-Object { $_.Tag.value })
    if ($data.needSelection -and $selected.Count -eq 0) {
      $ui.Problem.Text = $data.needSelection
      return
    }
    $script:result = @{
      cancelled = $false
      selected = $selected
      merge_strategy = $(if ($ui.MergeAppend.IsChecked) { 'merge' } else { 'skip' })
    }
    $window.Close()
  })

  # Traz a janela para a frente do terminal
  $window.Add_ContentRendered({
    [Console]::Out.WriteLine('aberta')  # avisa o Node que a janela apareceu
    $window.Topmost = $true
    [void]$window.Activate()
    $window.Topmost = $false
    [void]$ui.Confirm.Focus()
  })

  [void]$window.ShowDialog()
  [IO.File]::WriteAllText($OutputFile, (ConvertTo-Json $script:result -Depth 5))
  exit 0
}
catch {
  $bytes = [Text.Encoding]::UTF8.GetBytes($_.Exception.Message)
  [Console]::OpenStandardError().Write($bytes, 0, $bytes.Length)
  exit 1
}
