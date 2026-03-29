require('events').EventEmitter.prototype._maxListeners = 100;
const sourcebin = require('sourcebin_js');  
const Discord = require("discord.js");
const config = require("./config.json");
const { Client, Intents, MessageEmbed, MessageActionRow, MessageButton, MessageSelectMenu, Modal, TextInputComponent } = require('discord.js');
const { REST } = require('@discordjs/rest');
const { Routes } = require('discord-api-types/v9');

const client = new Client({
  intents: [Intents.FLAGS.GUILDS, Intents.FLAGS.GUILD_MEMBERS, Intents.FLAGS.GUILD_MESSAGES, Intents.FLAGS.GUILD_VOICE_STATES],
  partials: ['MESSAGE', 'CHANNEL', 'REACTION']
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ID RUOLI
const ROLE_COMMANDS_ID = "1487780490164310126"; // Ruolo Staff Autorizzato
const ROLE_BLACKLIST_TICKET = "1487619181661786152"; // Ruolo che NON può usare i bottoni nel ticket

// --- REGISTRAZIONE COMANDI ---
const commands = [
  { name: 'ticket', description: 'Invia il sistema ticket nzz CFG' },
  { name: 'verify', description: 'Invia il messaggio di verifica' },
  { name: 'clear', description: 'Pulisce la chat', options: [{ name: 'quantità', type: 4, description: 'Messaggi da eliminare', required: true }] }
];

client.once('ready', async () => {
  console.log(`Bot Online! Registrato come ${client.user.tag}`);
  const rest = new REST({ version: '9' }).setToken(config.token);
  try {
    await rest.put(Routes.applicationGuildCommands(client.user.id, config.guild), { body: commands });
    console.log("Comandi Slash caricati correttamente.");
  } catch (error) { console.error(error); }
});

// --- GESTORE INTERAZIONI ---
client.on('interactionCreate', async interaction => {
  
  // 1. COMANDI SLASH (CON CONTROLLO RUOLO)
  if (interaction.isCommand()) {
    if (!interaction.member.roles.cache.has(ROLE_COMMANDS_ID)) {
        return interaction.reply({ content: "❌ Non hai il ruolo necessario per utilizzare questo comando.", ephemeral: true });
    }

    if (interaction.commandName === 'ticket') {
      const select = new MessageActionRow().addComponents(
        new MessageSelectMenu()
          .setCustomId('select_ticket_main')
          .setPlaceholder('Seleziona una categoria...')
          .addOptions([
            { label: 'Supporto Tecnico', value: 'supp', emoji: '🆘', description: 'Problemi tecnici o configurazioni.' },
            { label: 'Partnership', value: 'partner', emoji: '🤝', description: 'Proposte di collaborazione.' },
          ]),
      );

      const embed = new MessageEmbed()
        .setTitle("Ticket System - nzz CFG")
        .setAuthor({ name: "nzz CFG - Assistenza", iconURL: "https://media.discordapp.net/attachments/1093850833306783756/1487778282735796346/static.png" })
        .setThumbnail("https://media.discordapp.net/attachments/1093850833306783756/1487778282735796346/static.png")
        .setDescription(
          "Benvenuto nel sistema di assistenza ticket **nzz CFG**.\n\n" +
          "Attraverso questo sistema, potrai parlare direttamente con il **nostro** team.\n" +
          "Sei pregato di **selezionare una categoria** dal menu a tendina qui sotto.\n\n" +
          "🟢 Ticket Online.\n" +
          "🟢 Supporto: **24/7**.\n" +
          "🔘 Week-End: **Assistenza non garantita**"
        )
        .setColor("#2f3136")
        .setFooter({ text: "© 2026 nzz CFG" });

      await interaction.reply({ content: "Sistema Ticket inviato!", ephemeral: true });
      return interaction.channel.send({ embeds: [embed], components: [select] });
    }

    if (interaction.commandName === 'clear') {
        const amount = interaction.options.getInteger('quantità');
        await interaction.channel.bulkDelete(amount, true);
        return interaction.reply({ content: `✅ Rimossi **${amount}** messaggi.`, ephemeral: true });
    }

    if (interaction.commandName === 'verify') {
        const row = new MessageActionRow().addComponents(
            new MessageButton()
                .setLabel('Verificati')
                .setStyle('SUCCESS')
                .setCustomId('ciaos')
                .setEmoji('✅')
        );

        const embed = new MessageEmbed()
            .setTitle("Sistema di Verifica - nzz CFG")
            .setAuthor({ name: "nzz CFG - Verifica", iconURL: "https://media.discordapp.net/attachments/1093850833306783756/1487778282735796346/static.png" })
            .setThumbnail("https://media.discordapp.net/attachments/1093850833306783756/1487778282735796346/static.png")
            .setDescription(
                "Benvenuto su **nzz CFG**!\n\n" +
                "Per accedere a tutti i canali del server e sbloccare le funzionalità del bot, clicca sul pulsante **Verificati** qui sotto.\n\n" +
                "🟢 Procedura istantanea\n"
            )
            .setColor('#2f3136')
            .setFooter({ text: "© 2026 nzz CFG | Sicurezza Server" });

        await interaction.reply({ content: "Messaggio di verifica inviato.", ephemeral: true });
        return interaction.channel.send({ embeds: [embed], components: [row] });
    }
  }

  // 2. GESTIONE AZIONI TICKET (CONTROLLO BLACKLIST RUOLO)
  if (interaction.isSelectMenu() && interaction.customId === 'ticket_actions') {
    // Blocco per il ruolo specificato (ID: 1487619181661786152)
    if (interaction.member.roles.cache.has(ROLE_BLACKLIST_TICKET)) {
        return interaction.reply({ content: "❌ Non hai l'autorizzazione per utilizzare i comandi di gestione in questo ticket.", ephemeral: true });
    }

    const action = interaction.values[0];
    const memberId = interaction.channel.topic?.split('・')[1];

    if (action === 'add_user' || action === 'rem_user') {
        const isAdd = action === 'add_user';
        const modal = new Modal()
            .setCustomId(isAdd ? 'modal_add' : 'modal_rem')
            .setTitle(isAdd ? 'Aggiungi Utente' : 'Rimuovi Utente');

        const input = new TextInputComponent()
            .setCustomId('user_id')
            .setLabel("ID Utente")
            .setStyle('SHORT')
            .setPlaceholder("Inserisci l'ID dell'utente...")
            .setRequired(true);

        modal.addComponents(new MessageActionRow().addComponents(input));
        return await interaction.showModal(modal);
    }

    if (action === 'fcticket_action') {
        await interaction.reply({ content: "Chiusura del ticket in corso..." });
        const user = await client.users.fetch(memberId).catch(() => null);
        
        const messages = await interaction.channel.messages.fetch();
        const content = messages.map(m => `${m.createdAt.toLocaleString()} - ${m.author.tag}: ${m.content}`).reverse().join('\n');
        let transcriptUrl = "Non disponibile";
        try {
            const bin = await sourcebin.create([{ name: 'transcript', content, languageId: 'text' }], { title: `Log Ticket ${interaction.channel.name}` });
            transcriptUrl = bin.url;
        } catch (e) {}

        if (user) {
            const embedDM = new MessageEmbed()
                .setTitle("Ticket Finalizzato")
                .setThumbnail("https://media.discordapp.net/attachments/1093850833306783756/1487778282735796346/static.png")
                .setDescription(`Ciao **${user.username}**. Il tuo ticket su **nzz CFG** è stato chiuso.\n\n[Cronologia Ticket](${transcriptUrl})`)
                .setColor("#ff0000")
                .setFooter({ text: "© 2026 nzz CFG" });
            
            await user.send({ embeds: [embedDM] }).catch(() => {});
        }

        const callChan = interaction.guild.channels.cache.find(c => c.name.toLowerCase().includes(interaction.channel.name.toLowerCase()) && c.type === 'GUILD_VOICE');
        if (callChan) await callChan.delete().catch(() => {});

        await sleep(4000);
        return interaction.channel.delete();
    }
    
    if (action === 'create_call') {
        const call = await interaction.guild.channels.create(`📞・Call-${interaction.channel.name}`, {
            type: 'GUILD_VOICE',
            parent: interaction.channel.parentId,
            permissionOverwrites: interaction.channel.permissionOverwrites.cache.map(p => p)
        });
        return interaction.reply({ content: `✅ Canale vocale creato: ${call}` });
    }

    if (action === 'poke_user') {
        return interaction.reply({ content: `<@${memberId}>, lo staff ha bisogno della tua attenzione!` });
    }
  }

  // 3. APERTURA TICKET E MODAL INIZIALE
  if (interaction.isSelectMenu() && interaction.customId === 'select_ticket_main') {
    const modal = new Modal().setCustomId(`modal_apertura_${interaction.values[0]}`).setTitle('Dettagli del Ticket');
    const input = new TextInputComponent().setCustomId('motivo_ticket').setLabel("Motivo del ticket?").setStyle('PARAGRAPH').setRequired(true);
    modal.addComponents(new MessageActionRow().addComponents(input));
    return await interaction.showModal(modal);
  }

  if (interaction.isModalSubmit() && interaction.customId.startsWith('modal_apertura_')) {
    const type = interaction.customId.split('_')[2];
    const motivo = interaction.fields.getTextInputValue('motivo_ticket');
    await interaction.deferReply({ ephemeral: true });

    const channel = await interaction.guild.channels.create(`${type === 'supp' ? '🆘' : '🤝'}・${interaction.user.username}`, {
      type: 'GUILD_TEXT',
      parent: type === 'supp' ? config.supportcategory : config.partnercategory,
      topic: `Utente・${interaction.user.id}`,
      permissionOverwrites: [
        { id: interaction.user.id, allow: ['VIEW_CHANNEL', 'SEND_MESSAGES', 'ATTACH_FILES'] },
        { id: config.staffrole, allow: ['VIEW_CHANNEL', 'SEND_MESSAGES'] },
        { id: interaction.guild.id, deny: ['VIEW_CHANNEL'] },
      ],
    });

    // Embed di benvenuto all'interno del ticket (Ripristinato)
    const embedWelcome = new MessageEmbed()
        .setColor("#2f3136")
        .setThumbnail("https://media.discordapp.net/attachments/1093850833306783756/1487778282735796346/static.png")
        .setAuthor({ name: `Ticket Aperto da @${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
        .setDescription(`Ciao <@${interaction.user.id}>, benvenuto nel tuo ticket!\n\nIl nostro team sarà presto con te per assisterti.\n\n**Dettagli del Ticket:**`)
        .addFields(
            { name: "Categoria:", value: `${type === 'supp' ? 'Supporto' : 'Partnership'}`, inline: true },
            { name: "Motivo:", value: `\`\`\`${motivo}\`\`\``, inline: false }
        );

    const actionMenu = new MessageActionRow().addComponents(
        new MessageSelectMenu()
            .setCustomId('ticket_actions')
            .setPlaceholder('Azioni Rapide')
            .addOptions([
                { label: 'Aggiungi Utente', value: 'add_user', emoji: '👤' },
                { label: 'Rimuovi Utente', value: 'rem_user', emoji: '👥' },
                { label: 'Crea Call', value: 'create_call', emoji: '📞' },
                { label: 'Finalizza Ticket', value: 'fcticket_action', emoji: '🚫' },
            ]),
    );

    await channel.send({ content: `<@${interaction.user.id}> | <@&${config.staffrole}>`, embeds: [embedWelcome], components: [actionMenu] });
    return interaction.editReply({ content: `Ticket aperto in <#${channel.id}>` });
  }

  // 4. ESECUZIONE MODAL AGGIUNGI/RIMUOVI
  if (interaction.isModalSubmit()) {
    if (interaction.customId === 'modal_add' || interaction.customId === 'modal_rem') {
        const userId = interaction.fields.getTextInputValue('user_id');
        const target = await interaction.guild.members.fetch(userId).catch(() => null);
        if (!target) return interaction.reply({ content: "❌ Utente non trovato!", ephemeral: true });

        if (interaction.customId === 'modal_add') {
            await interaction.channel.permissionOverwrites.edit(target, { VIEW_CHANNEL: true, SEND_MESSAGES: true });
            return interaction.reply({ content: `✅ <@${userId}> aggiunto.` });
        } else {
            await interaction.channel.permissionOverwrites.delete(target);
            return interaction.reply({ content: `❌ <@${userId}> rimosso.` });
        }
    }
  }

  // 5. PULSANTE VERIFICA
  if (interaction.isButton() && interaction.customId === "ciaos") {
    await interaction.member.roles.add(ROLE_BLACKLIST_TICKET).catch(() => {});
    return interaction.reply({ content: "✅ Verifica completata con successo!", ephemeral: true });
  }
});

// --- LOG BENVENUTO ---
client.on("guildMemberAdd", member => {
  if (member.user.bot) return;
  const embed = new MessageEmbed()
    .setAuthor({ name: "nzz CFG - Benvenuto", iconURL: "https://media.discordapp.net/attachments/1093850833306783756/1487778282735796346/static.png" })
    .setDescription(`Benvenuto ${member.toString()}! Sei il nostro **${member.guild.memberCount}° membro**.`)
    .setColor("#2f3136")
    .setThumbnail("https://media.discordapp.net/attachments/1093850833306783756/1487778282735796346/static.png")
    .setTimestamp();

  const logChannel = client.channels.cache.get("1487615510408335511");
  if (logChannel) logChannel.send({ embeds: [embed] });
});

// --- COUNTER MEMBRI ---
client.on("ready", async () => {
  const guild = client.guilds.cache.get("1487225326663893144");
  if(!guild) return;
  const updateCounter = () => {
    const canale = guild.channels.cache.get("1487820584279740487");
    if (canale) canale.setName(`👥・${guild.memberCount} Membri`).catch(() => {});
  };
  updateCounter();
  setInterval(updateCounter, 600000);
});

client.login(config.token);