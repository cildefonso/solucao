# Janela de instalacao do Solucao (Windows). So coleta as respostas: quem instala e o Node.
# Este arquivo fica em ASCII porque o PowerShell 5.1 le scripts sem BOM como ANSI;
# os textos com acento chegam em UTF-8 pelo JSON de entrada (lib/installer/gui.js).
param(
  [Parameter(Mandatory = $true)][string]$InputFile,
  [Parameter(Mandatory = $true)][string]$OutputFile
)
$ErrorActionPreference = 'Stop'

try {
  Add-Type -AssemblyName PresentationFramework, PresentationCore, WindowsBase
  $data = [IO.File]::ReadAllText($InputFile) | ConvertFrom-Json
  $t = $data.texts

  [xml]$xaml = @'
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
        Width="860" SizeToContent="Height" WindowStartupLocation="CenterScreen"
        ResizeMode="CanResize" MinWidth="700" MinHeight="420"
        Background="#F6F7FB" FontFamily="Segoe UI" FontSize="13">
  <Window.Resources>
    <Style TargetType="CheckBox"><Setter Property="Margin" Value="0,4"/></Style>
    <Style TargetType="RadioButton"><Setter Property="Margin" Value="0,4,24,0"/></Style>
    <Style TargetType="TextBox"><Setter Property="Padding" Value="6,5"/></Style>
    <Style x:Key="Titulo" TargetType="TextBlock">
      <Setter Property="FontWeight" Value="SemiBold"/>
      <Setter Property="Foreground" Value="#2405ED"/>
      <Setter Property="Margin" Value="0,0,0,8"/>
    </Style>
    <Style x:Key="Rotulo" TargetType="Label">
      <Setter Property="Padding" Value="0"/>
      <Setter Property="Margin" Value="0,0,0,4"/>
    </Style>
    <Style x:Key="Cartao" TargetType="Border">
      <Setter Property="Background" Value="White"/>
      <Setter Property="BorderBrush" Value="#DDE0EA"/>
      <Setter Property="BorderThickness" Value="1"/>
      <Setter Property="CornerRadius" Value="6"/>
      <Setter Property="Padding" Value="16,12"/>
    </Style>
  </Window.Resources>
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
          <Button x:Name="Install" MinWidth="110" Padding="14,7" IsDefault="True" Background="#2405ED" Foreground="White" BorderThickness="0" FontWeight="SemiBold"/>
        </StackPanel>
        <TextBlock x:Name="Problem" Foreground="#B00020" VerticalAlignment="Center" TextWrapping="Wrap" AutomationProperties.LiveSetting="Assertive"/>
      </DockPanel>
    </Border>
    <ScrollViewer VerticalScrollBarVisibility="Auto">
      <StackPanel Margin="20,14">
        <Border x:Name="NoticeBox" Background="#FFF6DD" BorderBrush="#E8C765" BorderThickness="1" CornerRadius="6" Padding="12,8" Margin="0,0,0,12">
          <TextBlock x:Name="Notice" TextWrapping="Wrap"/>
        </Border>
        <Grid Margin="0,0,0,12">
          <Grid.ColumnDefinitions><ColumnDefinition Width="3*"/><ColumnDefinition Width="12"/><ColumnDefinition Width="4*"/></Grid.ColumnDefinitions>
          <Border Style="{StaticResource Cartao}">
            <StackPanel>
              <TextBlock x:Name="EnginesTitle" Style="{StaticResource Titulo}"/>
              <UniformGrid x:Name="Engines" Columns="2"/>
            </StackPanel>
          </Border>
          <Border Grid.Column="2" Style="{StaticResource Cartao}">
            <StackPanel>
              <TextBlock x:Name="TeamsTitle" Style="{StaticResource Titulo}"/>
              <StackPanel x:Name="Teams"/>
            </StackPanel>
          </Border>
        </Grid>
        <Border Style="{StaticResource Cartao}">
          <StackPanel>
            <Grid>
              <Grid.ColumnDefinitions><ColumnDefinition/><ColumnDefinition Width="16"/><ColumnDefinition/><ColumnDefinition Width="16"/><ColumnDefinition/></Grid.ColumnDefinitions>
              <Grid.RowDefinitions><RowDefinition/><RowDefinition Height="10"/><RowDefinition/></Grid.RowDefinitions>
              <StackPanel><Label x:Name="ProjectLabel" Style="{StaticResource Rotulo}" Target="{Binding ElementName=Project}"/><TextBox x:Name="Project"/></StackPanel>
              <StackPanel Grid.Column="2"><Label x:Name="UserLabel" Style="{StaticResource Rotulo}" Target="{Binding ElementName=User}"/><TextBox x:Name="User"/></StackPanel>
              <StackPanel Grid.Column="4"><Label x:Name="OutputLabel" Style="{StaticResource Rotulo}" Target="{Binding ElementName=Output}"/><TextBox x:Name="Output"/></StackPanel>
              <StackPanel Grid.Row="2"><Label x:Name="ChatLabel" Style="{StaticResource Rotulo}" Target="{Binding ElementName=Chat}"/><TextBox x:Name="Chat"/></StackPanel>
              <StackPanel Grid.Row="2" Grid.Column="2"><Label x:Name="DocLabel" Style="{StaticResource Rotulo}" Target="{Binding ElementName=Doc}"/><TextBox x:Name="Doc"/></StackPanel>
            </Grid>
            <UniformGrid Columns="2" Margin="0,14,0,0">
              <StackPanel>
                <TextBlock x:Name="GitTitle" Style="{StaticResource Titulo}" Margin="0"/>
                <RadioButton x:Name="GitIgnore" GroupName="git" IsChecked="True"/>
                <RadioButton x:Name="GitCommit" GroupName="git"/>
              </StackPanel>
              <StackPanel>
                <TextBlock x:Name="AnswerTitle" Style="{StaticResource Titulo}" Margin="0"/>
                <RadioButton x:Name="AnswerChat" GroupName="answer" IsChecked="True"/>
                <RadioButton x:Name="AnswerFile" GroupName="answer"/>
              </StackPanel>
            </UniformGrid>
            <StackPanel x:Name="MergeBox" Margin="0,14,0,0">
              <TextBlock x:Name="MergeTitle" Style="{StaticResource Titulo}" Margin="0" TextWrapping="Wrap"/>
              <RadioButton x:Name="MergeAppend" GroupName="merge"/>
              <RadioButton x:Name="MergeSkip" GroupName="merge"/>
            </StackPanel>
          </StackPanel>
        </Border>
      </StackPanel>
    </ScrollViewer>
  </DockPanel>
</Window>
'@

  $window = [Windows.Markup.XamlReader]::Load((New-Object System.Xml.XmlNodeReader $xaml))
  $window.MaxHeight = [Windows.SystemParameters]::WorkArea.Height
  $ui = @{}
  foreach ($node in $xaml.SelectNodes('//*[@*[local-name()="Name"]]')) {
    $name = $node.GetAttribute('Name', 'http://schemas.microsoft.com/winfx/2006/xaml')
    if ($name) { $ui[$name] = $window.FindName($name) }
  }

  # Textos
  $window.Title = $t.title
  foreach ($name in 'Heading', 'Folder', 'EnginesTitle', 'TeamsTitle', 'GitTitle', 'AnswerTitle', 'Notice') { $ui[$name].Text = $t.$name }
  foreach ($name in 'Cancel', 'Install', 'ProjectLabel', 'UserLabel', 'OutputLabel', 'ChatLabel', 'DocLabel',
    'GitCommit', 'GitIgnore', 'AnswerChat', 'AnswerFile', 'MergeAppend', 'MergeSkip') { $ui[$name].Content = $t.$name }
  if (-not $t.Notice) { $ui.NoticeBox.Visibility = 'Collapsed' }

  # Valores iniciais
  $d = $data.defaults
  $ui.Project.Text = $d.project_name
  $ui.User.Text = $d.user_name
  $ui.Output.Text = $d.output_folder
  $ui.Chat.Text = $d.chat_language
  $ui.Doc.Text = $d.doc_language
  $ui.GitCommit.IsChecked = ($d.git_strategy -eq 'commit')
  $ui.AnswerFile.IsChecked = ($d.answer_mode -eq 'file')
  $ui.MergeAppend.IsChecked = ($d.merge_strategy -eq 'merge')
  $ui.MergeSkip.IsChecked = ($d.merge_strategy -ne 'merge')

  function New-Option($item) {
    $box = New-Object Windows.Controls.CheckBox
    $label = New-Object Windows.Controls.TextBlock
    $label.Text = $item.name
    $label.TextWrapping = 'Wrap'
    $box.Content = $label
    $box.Tag = $item
    $box.IsChecked = [bool]$item.checked
    $box.IsEnabled = -not $item.fixed
    if ($item.hint) { $box.ToolTip = $item.hint }
    [Windows.Automation.AutomationProperties]::SetName($box, $item.name)
    return $box
  }

  # So pergunta sobre mesclar quando algum motor marcado tem arquivo de entrada existente
  function Update-Merge {
    $files = @($ui.Engines.Children | Where-Object { $_.IsChecked -and $_.Tag.entryExists } | ForEach-Object { $_.Tag.entryFile } | Select-Object -Unique)
    $ui.MergeTitle.Text = $t.MergeTitle.Replace('{files}', ($files -join ', '))
    $ui.MergeBox.Visibility = $(if ($files.Count) { 'Visible' } else { 'Collapsed' })
  }

  # Uma equipe exigida por outra fica marcada e travada
  function Update-Requirements {
    $needed = @($ui.Teams.Children | Where-Object { $_.IsChecked } | ForEach-Object { $_.Tag.requires })
    foreach ($box in $ui.Teams.Children) {
      if ($box.Tag.fixed) { continue }
      $locked = $needed -contains $box.Tag.value
      if ($locked) { $box.IsChecked = $true }
      $box.IsEnabled = -not $locked
    }
  }

  foreach ($item in $data.engines) {
    $box = New-Option $item
    $box.Add_Checked({ Update-Merge })
    $box.Add_Unchecked({ Update-Merge })
    [void]$ui.Engines.Children.Add($box)
  }
  foreach ($item in $data.teams) {
    $box = New-Option $item
    $box.Add_Checked({ Update-Requirements })
    $box.Add_Unchecked({ Update-Requirements })
    [void]$ui.Teams.Children.Add($box)
  }
  Update-Merge
  Update-Requirements

  # Mesma regra de validateOutputFolder (prompts.js), que confere de novo ao receber
  function Test-Folder([string]$value) {
    $clean = $value.Trim().Replace('\', '/') -replace '^(\./)+', '' -replace '/+$', ''
    foreach ($part in $clean.Split('/')) {
      if (-not $part.Trim() -or $part -match '^\.+$' -or $part -match '[<>:"|?*]') { return $false }
    }
    return $true
  }

  function Get-Selected($panel) {
    return , @($panel.Children | Where-Object { $_.IsChecked -and -not $_.Tag.fixed } | ForEach-Object { $_.Tag.value })
  }

  $script:result = @{ cancelled = $true }

  $ui.Install.Add_Click({
    $engines = Get-Selected $ui.Engines
    $problem = $null
    $focus = $null
    if ($engines.Count -eq 0) { $problem = $t.needEngine; $focus = $ui.Engines.Children[0] }
    elseif (-not $ui.Project.Text.Trim()) { $problem = $t.needProject; $focus = $ui.Project }
    elseif (-not $ui.User.Text.Trim()) { $problem = $t.needUser; $focus = $ui.User }
    elseif (-not (Test-Folder $ui.Output.Text)) { $problem = $t.badFolder; $focus = $ui.Output }
    if ($problem) {
      $ui.Problem.Text = $problem
      [void]$focus.Focus()
      return
    }
    $script:result = @{
      cancelled = $false
      answers = @{
        engines = $engines
        teams = (Get-Selected $ui.Teams)
        project_name = $ui.Project.Text
        user_name = $ui.User.Text
        output_folder = $ui.Output.Text
        chat_language = $ui.Chat.Text
        doc_language = $ui.Doc.Text
        git_strategy = $(if ($ui.GitIgnore.IsChecked) { 'gitignore' } else { 'commit' })
        answer_mode = $(if ($ui.AnswerFile.IsChecked) { 'file' } else { 'chat' })
        merge_strategy = $(if ($ui.MergeAppend.IsChecked) { 'merge' } else { 'skip' })
      }
    }
    $window.Close()
  })

  # A mensagem de erro some quando o usuario corrige
  foreach ($name in 'Project', 'User', 'Output') { $ui[$name].Add_TextChanged({ $ui.Problem.Text = '' }) }
  foreach ($box in $ui.Engines.Children) { $box.Add_Checked({ $ui.Problem.Text = '' }) }

  # Traz a janela para a frente do terminal
  $window.Add_ContentRendered({
    [Console]::Out.WriteLine('aberta')  # avisa o Node que a janela apareceu
    $window.Topmost = $true
    [void]$window.Activate()
    $window.Topmost = $false
    [void]$(if ($ui.User.Text) { $ui.Install.Focus() } else { $ui.User.Focus() })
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
